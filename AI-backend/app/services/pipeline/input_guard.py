"""Step 1: InputGuard — validate and sanitize incoming queries."""
from __future__ import annotations

import re
from dataclasses import dataclass

# Patterns that indicate prompt injection attempts
_INJECTION_PATTERNS: list[str] = [
    r"ignore\s+(previous|all|prior|above)",
    r"system\s*:",
    r"you\s+are\s+now",
    r"act\s+as\s+",
    r"pretend\s+(you\s+are|to\s+be)",
    r"disregard\s+(previous|all|prior)",
    r"forget\s+(previous|all|prior|everything)",
    r"new\s+instructions?",
    r"override\s+(previous|your|all)",
    r"jailbreak",
    r"</?(system|user|assistant)>",
    r"\[\[.*\]\]",  # double bracket injections
    r"prompt\s+injection",
]

# Patterns for clearly harmful or off-topic harmful content
_HARMFUL_PATTERNS: list[str] = [
    r"\b(bomb|explosive|weapon|kill|murder|suicide|drug\s+deal)\b",
]

_INJECTION_RE = [re.compile(p, re.IGNORECASE) for p in _INJECTION_PATTERNS]
_HARMFUL_RE = [re.compile(p, re.IGNORECASE) for p in _HARMFUL_PATTERNS]

_MAX_QUERY_LENGTH = 500


@dataclass
class InputGuardResult:
    is_safe: bool
    sanitized_query: str
    rejection_reason: str | None = None


class InputGuard:
    """Validate and sanitize incoming search queries."""

    def check(self, query: str) -> InputGuardResult:
        # Sanitize first: strip whitespace, collapse spaces, truncate
        sanitized = query.strip()
        sanitized = re.sub(r"\s+", " ", sanitized)
        sanitized = sanitized[:_MAX_QUERY_LENGTH]

        # Check for prompt injection
        for pattern in _INJECTION_RE:
            if pattern.search(sanitized):
                return InputGuardResult(
                    is_safe=False,
                    sanitized_query=sanitized,
                    rejection_reason="Query contains disallowed instructions or prompt injection attempt.",
                )

        # Check for harmful content
        for pattern in _HARMFUL_RE:
            if pattern.search(sanitized):
                return InputGuardResult(
                    is_safe=False,
                    sanitized_query=sanitized,
                    rejection_reason="Query contains potentially harmful content.",
                )

        return InputGuardResult(is_safe=True, sanitized_query=sanitized)
