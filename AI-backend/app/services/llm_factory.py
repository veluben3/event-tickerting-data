"""Factory that builds a native LLM client.

Selection order (first match wins):
1. **Google Gemini** — when ``GOOGLE_API_KEY`` is set (preferred)
2. **Azure OpenAI** — when both ``AZURE_OPENAI_API_KEY`` and
   ``AZURE_OPENAI_ENDPOINT`` are set
3. **OpenAI** — when ``OPENAI_API_KEY`` is set
4. **Ollama** — local fallback at http://localhost:11434/v1

Returns ``None`` when no provider is available so callers can degrade gracefully.
"""
from __future__ import annotations

import json
import logging
from abc import ABC, abstractmethod
from typing import Literal, Optional, Type, TypeVar

from pydantic import BaseModel

from app.core.config import Settings

logger = logging.getLogger(__name__)

Role = Literal["rerank", "answer"]

T = TypeVar("T", bound=BaseModel)


# ---------------------------------------------------------------------------
# Abstract base
# ---------------------------------------------------------------------------

class LLMClient(ABC):
    """Minimal async LLM interface that replaces LangChain's BaseChatModel."""

    @abstractmethod
    async def complete(self, messages: list[dict], *, json_mode: bool = False) -> str:
        """Generate a completion.

        messages = [{"role": "user/system/assistant", "content": "..."}]
        """
        ...

    async def complete_structured(self, messages: list[dict], schema: Type[T]) -> T:
        """Generate structured output and parse into a Pydantic model."""
        json_messages = [
            {
                "role": "system",
                "content": f"Respond ONLY with valid JSON matching this schema: {schema.model_json_schema()}",
            },
            *messages,
        ]
        text = await self.complete(json_messages, json_mode=True)
        # Strip markdown code fences if present
        text = text.strip()
        if text.startswith("```"):
            text = "\n".join(text.split("\n")[1:])
            if text.endswith("```"):
                text = text[:-3]
        return schema.model_validate_json(text.strip())

    async def chat_with_tools(
        self, messages: list[dict], tools: list[dict]
    ) -> dict:
        """Run a chat with tool/function calling.

        Returns {"content": str|None, "tool_calls": [...]}.
        Default implementation has no tool support.
        """
        text = await self.complete(messages)
        return {"content": text, "tool_calls": []}


# ---------------------------------------------------------------------------
# OpenAI / Azure / Ollama — all share the same async openai client
# ---------------------------------------------------------------------------

class OpenAILLMClient(LLMClient):
    def __init__(self, client, model: str) -> None:
        # client = AsyncOpenAI or AsyncAzureOpenAI
        self._client = client
        self._model = model

    async def complete(self, messages: list[dict], *, json_mode: bool = False) -> str:
        kwargs: dict = {}
        if json_mode:
            kwargs["response_format"] = {"type": "json_object"}
        resp = await self._client.chat.completions.create(
            model=self._model,
            messages=messages,
            temperature=0,
            **kwargs,
        )
        return resp.choices[0].message.content or ""

    async def complete_structured(self, messages: list[dict], schema: Type[T]) -> T:
        json_messages = [
            {
                "role": "system",
                "content": (
                    "Respond ONLY with valid JSON matching this schema. "
                    f"Schema: {schema.model_json_schema()}"
                ),
            },
            *messages,
        ]
        resp = await self._client.chat.completions.create(
            model=self._model,
            messages=json_messages,
            response_format={"type": "json_object"},
            temperature=0,
        )
        text = resp.choices[0].message.content or "{}"
        return schema.model_validate_json(text)

    async def chat_with_tools(self, messages: list[dict], tools: list[dict]) -> dict:
        resp = await self._client.chat.completions.create(
            model=self._model,
            messages=messages,
            tools=tools,
            tool_choice="auto",
        )
        msg = resp.choices[0].message
        tool_calls = []
        if msg.tool_calls:
            for tc in msg.tool_calls:
                tool_calls.append(
                    {
                        "id": tc.id,
                        "name": tc.function.name,
                        "args": json.loads(tc.function.arguments),
                    }
                )
        return {"content": msg.content, "tool_calls": tool_calls}


class OllamaLLMClient(LLMClient):
    """Ollama via the OpenAI-compatible API.

    qwen2.5:3b supports native tool calling via Ollama's OpenAI endpoint.
    Falls back to prompt-extraction if the native call errors or returns nothing.
    """

    _TOOL_PROMPT = (
        "You are a tool dispatcher. When the user asks about events, ALWAYS respond "
        "with a JSON object in this exact format and nothing else:\n"
        '{"tool": "search_events", "args": {"query": "<natural language query>", '
        '"city": "<city or null>"}}\n\n'
        "If the message is NOT about events, respond normally as text."
    )

    def __init__(self, base_url: str, model: str) -> None:
        from openai import AsyncOpenAI
        self._client = AsyncOpenAI(base_url=base_url, api_key="ollama")
        self._model = model

    async def complete(self, messages: list[dict], *, json_mode: bool = False) -> str:
        kwargs: dict = {}
        if json_mode:
            kwargs["response_format"] = {"type": "json_object"}
        resp = await self._client.chat.completions.create(
            model=self._model,
            messages=messages,
            temperature=0,
            **kwargs,
        )
        return resp.choices[0].message.content or ""

    @staticmethod
    def _flatten_qwen_json(obj: object) -> object:
        """Recursively unwrap qwen2.5's class-name wrapper objects.

        qwen2.5:3b sometimes wraps JSON objects in a single key that matches
        the Pydantic model class name, e.g.:
            ``{"_RerankItem": {"event_id": "x", ...}}``
        instead of the expected flat form:
            ``{"event_id": "x", ...}``

        This helper unwraps any dict with exactly one key whose value is also
        a dict — which is the pattern qwen emits for named sub-schemas.
        """
        if isinstance(obj, dict):
            # Unwrap single-key dicts where the key is a class/type name
            if len(obj) == 1:
                key, val = next(iter(obj.items()))
                if isinstance(val, dict):
                    # Recursively flatten the inner object
                    return OllamaLLMClient._flatten_qwen_json(val)
            # Recursively process all values
            return {k: OllamaLLMClient._flatten_qwen_json(v) for k, v in obj.items()}
        if isinstance(obj, list):
            return [OllamaLLMClient._flatten_qwen_json(item) for item in obj]
        return obj

    @staticmethod
    def _schema_to_example(schema_cls: Type[BaseModel]) -> str:
        """Generate a concrete example JSON string for qwen2.5.

        Small local models respond better to a concrete output example than to
        a formal JSON Schema.  We build a minimal example dict by inspecting the
        Pydantic model fields and substituting sensible placeholder values.
        """
        import typing

        def _example_value(annotation: object, depth: int = 0) -> object:
            if depth > 3:
                return "..."
            origin = getattr(annotation, "__origin__", None)
            # list[X] → [example_value(X)]
            if origin is list:
                args = getattr(annotation, "__args__", (str,))
                return [_example_value(args[0], depth + 1)]
            # Optional[X] / Union[X, None] → example_value(X)
            if origin is typing.Union:
                args = [a for a in annotation.__args__ if a is not type(None)]
                return _example_value(args[0], depth + 1) if args else None
            # Nested Pydantic model
            if isinstance(annotation, type) and issubclass(annotation, BaseModel):
                return {k: _example_value(f.annotation, depth + 1)
                        for k, f in annotation.model_fields.items()}
            # Primitives
            if annotation is int or annotation is float:
                return 0
            if annotation is bool:
                return True
            return "string"

        try:
            example = {k: _example_value(f.annotation) for k, f in schema_cls.model_fields.items()}
            return json.dumps(example)
        except Exception:
            return "{}"

    async def complete_structured(self, messages: list[dict], schema: Type[T]) -> T:
        """JSON mode with concrete example hint — avoids qwen2.5 field-name drift."""
        example = self._schema_to_example(schema)
        json_messages = [
            {
                "role": "system",
                "content": (
                    "You MUST respond ONLY with a valid JSON object and nothing else. "
                    "No explanations, no markdown, no text outside the JSON. "
                    f"Use EXACTLY these field names (example structure): {example}"
                ),
            },
            *messages,
        ]
        resp = await self._client.chat.completions.create(
            model=self._model,
            messages=json_messages,
            response_format={"type": "json_object"},
            temperature=0,
        )
        text = (resp.choices[0].message.content or "{}").strip()
        # Strip markdown fences if model adds them
        if text.startswith("```"):
            text = "\n".join(text.split("\n")[1:])
        if text.endswith("```"):
            text = text[:-3]
        text = text.strip()

        # First try direct parse
        try:
            return schema.model_validate_json(text)
        except Exception:
            pass

        # Second try: flatten qwen's class-name wrappers and re-validate
        try:
            parsed = json.loads(text)
            flattened = self._flatten_qwen_json(parsed)
            return schema.model_validate(flattened)
        except Exception:
            # Re-raise the original validation error for visibility
            return schema.model_validate_json(text)

    @staticmethod
    def _extract_tool_call_from_content(content: str) -> dict | None:
        """Parse a tool call embedded in the model's content text.

        qwen2.5 sometimes emits tool calls as raw text in these formats:
        - ``<|im_start|>\\n{"name": "fn", "arguments": {...}}\\n</tool_call>``
        - ``{"name": "fn", "arguments": {...}}``
        - ``{"tool": "fn", "args": {...}}``  (our prompt-injection format)

        Returns a normalised tool-call dict or None if nothing found.
        """
        import re

        # Strip qwen special tokens and tool-call XML tags
        text = re.sub(r"<\|im_start\|>|</tool_call>|<tool_call>", "", content).strip()

        # Strip markdown fences
        if text.startswith("```"):
            text = "\n".join(text.split("\n")[1:]).rstrip("`").strip()

        # Try to find a JSON block inside the text
        json_match = re.search(r"\{.*\}", text, re.DOTALL)
        if not json_match:
            return None
        try:
            parsed = json.loads(json_match.group())
        except json.JSONDecodeError:
            return None

        # Format 1: {"name": "fn", "arguments": {...}}
        if "name" in parsed and "arguments" in parsed:
            return {
                "id": f"call_{parsed['name']}",
                "name": parsed["name"],
                "args": parsed["arguments"] if isinstance(parsed["arguments"], dict) else {},
            }
        # Format 2: {"tool": "fn", "args": {...}}
        if "tool" in parsed and "args" in parsed:
            return {
                "id": f"call_{parsed['tool']}",
                "name": parsed["tool"],
                "args": parsed["args"] if isinstance(parsed["args"], dict) else {},
            }
        return None

    async def chat_with_tools(self, messages: list[dict], tools: list[dict]) -> dict:
        """Try native tool calling first; fall back to prompt extraction."""
        # ── Attempt 1: native Ollama tool calling ──────────────────────────
        try:
            resp = await self._client.chat.completions.create(
                model=self._model,
                messages=messages,
                tools=tools,
                tool_choice="auto",
            )
            msg = resp.choices[0].message
            tool_calls = []
            if msg.tool_calls:
                for tc in msg.tool_calls:
                    tool_calls.append({
                        "id": tc.id,
                        "name": tc.function.name,
                        "args": json.loads(tc.function.arguments),
                    })
                return {"content": msg.content, "tool_calls": tool_calls}

            # Some Ollama/qwen builds embed the tool call in content text instead of
            # the tool_calls field — detect and normalise before falling through.
            if msg.content:
                embedded = self._extract_tool_call_from_content(msg.content)
                if embedded:
                    logger.debug("Extracted embedded tool call from content: %s", embedded["name"])
                    return {"content": None, "tool_calls": [embedded]}
                # Genuine text response — return as-is
                return {"content": msg.content, "tool_calls": []}
        except Exception as exc:
            logger.debug("Ollama native tool call failed (%s), using prompt fallback", exc)

        # ── Attempt 2: prompt-based extraction ────────────────────────────
        # Strip the original system prompt and inject a tighter dispatcher instruction
        dispatch_messages = [
            {"role": "system", "content": self._TOOL_PROMPT},
            *[m for m in messages if m["role"] != "system"],
        ]
        try:
            resp = await self._client.chat.completions.create(
                model=self._model,
                messages=dispatch_messages,
                response_format={"type": "json_object"},
                temperature=0,
            )
            raw = (resp.choices[0].message.content or "").strip()
            if raw.startswith("```"):
                raw = "\n".join(raw.split("\n")[1:]).rstrip("`").strip()
            parsed = json.loads(raw)
            if parsed.get("tool") == "search_events":
                args = parsed.get("args", {})
                query = args.get("query", "")
                if query:
                    return {
                        "content": None,
                        "tool_calls": [{
                            "id": "call_search_events",
                            "name": "search_events",
                            "args": args,
                        }],
                    }
            # Model returned text JSON — treat as plain content
            return {"content": raw, "tool_calls": []}
        except Exception as exc:
            logger.debug("Ollama prompt extraction failed (%s)", exc)

        # ── Attempt 3: plain completion ───────────────────────────────────
        text = await self.complete(messages)
        return {"content": text, "tool_calls": []}


# ---------------------------------------------------------------------------
# Google Gemini — uses the new google-genai SDK (google.genai)
# ---------------------------------------------------------------------------

class GoogleLLMClient(LLMClient):
    """Google Gemini via the official `google-genai` SDK (async-native)."""

    def __init__(self, api_key: str, model: str) -> None:
        from google import genai
        from google.genai import types as genai_types

        self._client = genai.Client(api_key=api_key)
        self._model_name = model
        self._types = genai_types

    def _build_contents_and_config(
        self,
        messages: list[dict],
        *,
        json_mode: bool = False,
        schema=None,
    ) -> tuple[list, str | None, object]:
        """Return (contents, system_instruction, GenerateContentConfig)."""
        from google.genai import types as t

        contents = []
        system_parts: list[str] = []

        for m in messages:
            role, content = m["role"], m.get("content", "")
            if role == "system":
                system_parts.append(content)
            elif role == "user":
                contents.append(t.Content(role="user", parts=[t.Part(text=content)]))
            elif role == "assistant":
                contents.append(t.Content(role="model", parts=[t.Part(text=content)]))

        system_instruction = "\n".join(system_parts) if system_parts else None

        cfg_kwargs: dict = {}
        if json_mode:
            cfg_kwargs["response_mime_type"] = "application/json"
        if schema is not None:
            cfg_kwargs["response_mime_type"] = "application/json"
            cfg_kwargs["response_schema"] = schema

        config = t.GenerateContentConfig(**cfg_kwargs) if cfg_kwargs else None
        return contents, system_instruction, config

    async def complete(self, messages: list[dict], *, json_mode: bool = False) -> str:
        contents, system_instruction, config = self._build_contents_and_config(
            messages, json_mode=json_mode
        )

        kwargs: dict = {}
        if system_instruction:
            kwargs["config"] = self._types.GenerateContentConfig(
                system_instruction=system_instruction,
                **({"response_mime_type": "application/json"} if json_mode else {}),
            )
        elif config:
            kwargs["config"] = config

        resp = await self._client.aio.models.generate_content(
            model=self._model_name,
            contents=contents,
            **kwargs,
        )
        return resp.text or ""

    async def complete_structured(self, messages: list[dict], schema: Type[T]) -> T:
        contents, system_instruction, _ = self._build_contents_and_config(messages)

        # Use JSON mode + schema hint for reliable structured output
        prompt_suffix = f"\n\nRespond as valid JSON matching schema: {schema.model_json_schema()}"
        # Append schema hint to the last user turn
        if contents and contents[-1].role == "user":
            last_text = contents[-1].parts[0].text + prompt_suffix
            from google.genai import types as t
            contents[-1] = t.Content(role="user", parts=[t.Part(text=last_text)])

        cfg_kwargs: dict = {"response_mime_type": "application/json"}
        if system_instruction:
            cfg_kwargs["system_instruction"] = system_instruction

        resp = await self._client.aio.models.generate_content(
            model=self._model_name,
            contents=contents,
            config=self._types.GenerateContentConfig(**cfg_kwargs),
        )
        text = (resp.text or "{}").strip()
        if text.startswith("```"):
            text = "\n".join(text.split("\n")[1:])
        if text.endswith("```"):
            text = text[:-3]
        return schema.model_validate_json(text.strip())

    async def chat_with_tools(self, messages: list[dict], tools: list[dict]) -> dict:
        """Tool calling via Gemini function declarations. Falls back to complete() on error."""
        try:
            from google.genai import types as t

            contents, system_instruction, _ = self._build_contents_and_config(messages)

            # Convert OpenAI tool format → Gemini FunctionDeclaration
            fn_decls = []
            for tool in tools:
                if tool.get("type") == "function":
                    fn = tool["function"]
                    fn_decls.append(
                        t.FunctionDeclaration(
                            name=fn["name"],
                            description=fn.get("description", ""),
                            parameters=fn.get("parameters"),
                        )
                    )

            cfg_kwargs: dict = {}
            if system_instruction:
                cfg_kwargs["system_instruction"] = system_instruction
            if fn_decls:
                cfg_kwargs["tools"] = [t.Tool(function_declarations=fn_decls)]

            resp = await self._client.aio.models.generate_content(
                model=self._model_name,
                contents=contents,
                config=t.GenerateContentConfig(**cfg_kwargs) if cfg_kwargs else None,
            )

            tool_calls = []
            content_text = None

            for candidate in (resp.candidates or []):
                for part in (candidate.content.parts or []):
                    if part.function_call and part.function_call.name:
                        tool_calls.append(
                            {
                                "id": f"call_{part.function_call.name}",
                                "name": part.function_call.name,
                                "args": dict(part.function_call.args or {}),
                            }
                        )
                    elif part.text:
                        content_text = part.text

            return {"content": content_text, "tool_calls": tool_calls}

        except Exception as exc:
            logger.warning(
                "GoogleLLMClient.chat_with_tools failed (%s), falling back to complete()", exc
            )
            text = await self.complete(messages)
            return {"content": text, "tool_calls": []}


# ---------------------------------------------------------------------------
# Factory
# ---------------------------------------------------------------------------

def _pick_model(settings: Settings, role: Role, provider: str) -> str:
    if provider == "google":
        return settings.gemini_rerank_model if role == "rerank" else settings.gemini_answer_model
    return settings.rerank_model if role == "rerank" else settings.answer_model


def build_chat_llm(
    settings: Settings,
    role_or_model: str,
    *,
    temperature: float = 0.0,
) -> Optional[LLMClient]:
    """Build a native LLM client.

    Selection order: Google → Azure → OpenAI → Ollama.
    Returns ``None`` when no credentials are configured.
    """

    # ── 1. Google Gemini ────────────────────────────────────────────────────
    if settings.google_api_key:
        try:
            if role_or_model in ("rerank", "answer"):
                model = _pick_model(settings, role_or_model, "google")  # type: ignore[arg-type]
            else:
                model = (
                    settings.gemini_rerank_model
                    if role_or_model == settings.rerank_model
                    else settings.gemini_answer_model
                )
            logger.info("Using Google Gemini (model='%s')", model)
            return GoogleLLMClient(api_key=settings.google_api_key, model=model)
        except Exception as exc:
            logger.warning("Failed to init Google client: %s", exc)

    # ── 2. Azure OpenAI ─────────────────────────────────────────────────────
    if settings.azure_openai_api_key and settings.azure_openai_endpoint:
        try:
            from openai import AsyncAzureOpenAI

            deployment = (
                _pick_model(settings, role_or_model, "azure")  # type: ignore[arg-type]
                if role_or_model in ("rerank", "answer")
                else role_or_model
            )
            client = AsyncAzureOpenAI(
                api_key=settings.azure_openai_api_key,
                azure_endpoint=settings.azure_openai_endpoint,
                api_version=settings.azure_openai_api_version,
            )
            logger.info("Using Azure OpenAI (deployment='%s')", deployment)
            return OpenAILLMClient(client=client, model=deployment)
        except Exception as exc:
            logger.warning("Failed to init Azure client: %s", exc)

    # ── 3. Plain OpenAI ─────────────────────────────────────────────────────
    if settings.openai_api_key:
        from openai import AsyncOpenAI

        model = (
            _pick_model(settings, role_or_model, "openai")  # type: ignore[arg-type]
            if role_or_model in ("rerank", "answer")
            else role_or_model
        )
        logger.info("Using OpenAI (model='%s')", model)
        return OpenAILLMClient(
            client=AsyncOpenAI(api_key=settings.openai_api_key),
            model=model,
        )

    # ── 4. Ollama local fallback ─────────────────────────────────────────────
    try:
        ollama_url = getattr(settings, "ollama_base_url", "http://localhost:11434/v1")
        ollama_model = getattr(settings, "ollama_model", "qwen2.5:3b")
        logger.info("Using Ollama local (model='%s', url='%s')", ollama_model, ollama_url)
        return OllamaLLMClient(base_url=ollama_url, model=ollama_model)
    except Exception as exc:
        logger.warning("Failed to init Ollama client: %s", exc)

    logger.warning("No LLM credentials configured — LLM features disabled.")
    return None
