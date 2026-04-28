"""
Event poster generator: SD-Turbo content-specific background + Pillow overlay.

Pipeline per image
  1. Ask Ollama to convert event details → a short visual scene description.
  2. Generate that scene with SD-Turbo (realistic, no text).
  3. Composite gradient overlay + event text on top with Pillow.

Device / dtype rule  (MPS float16 produces blank images — known PyTorch bug):
  CUDA  → float16   (~0.3 s / poster)
  MPS   → float32   (~0.7 s / poster)   ← Apple Silicon
  CPU   → float32   (~20 s / poster)

Extra dependencies (pyproject.toml):
    diffusers>=0.30, accelerate>=0.30, Pillow>=10
"""
from __future__ import annotations

import asyncio
import base64
import gc
import io
import logging
import os
import threading
import time
from datetime import datetime
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from app.core.config import Settings

logger = logging.getLogger(__name__)

# ── Category colour palette ────────────────────────────────────────────────────
_CATEGORY_COLOR: dict[str, tuple[int, int, int]] = {
    "MUSIC":      (139,  92, 246),
    "SPORTS":     ( 37,  99, 235),
    "CONFERENCE": (  2, 132, 199),
    "THEATRE":    (180,  83,   9),
    "FESTIVAL":   (220,  38,  38),
    "COMEDY":     ( 22, 163,  74),
    "WORKSHOP":   (  8, 145, 178),
    "OTHER":      ( 71,  85, 105),
}

_NEGATIVE_PROMPT = (
    "text, words, letters, watermark, logo, faces, blurry, low quality, "
    "deformed, ugly, cartoon, anime, painting, poster"
)

_IMG_W, _IMG_H = 512, 512

# ── Prompt building ────────────────────────────────────────────────────────────

def _template_prompt(
    title: str, category: str, venue: str, city: str, description: str
) -> str:
    """
    Content-specific fallback prompt built purely from event fields.
    Used when Ollama is unavailable or too slow.
    """
    cat_scene: dict[str, str] = {
        "MUSIC":      "live music concert",
        "SPORTS":     "sports match stadium",
        "CONFERENCE": "professional conference auditorium",
        "THEATRE":    "theatre stage performance",
        "FESTIVAL":   "outdoor cultural festival",
        "COMEDY":     "live comedy show",
        "WORKSHOP":   "hands-on creative workshop",
        "OTHER":      "event gathering",
    }
    parts: list[str] = [cat_scene.get(category.upper(), "event")]
    if venue:
        parts.append(f"at {venue}")
    if city:
        parts.append(f"in {city}")
    # First sentence of description provides strong visual context
    if description:
        first = description.split(".")[0].strip()[:60]
        if first:
            parts.append(first)
    parts += ["photorealistic", "professional photography",
              "dramatic lighting", "no text", "no signs"]
    return ", ".join(p for p in parts if p)


async def _rewrite_custom_prompt(
    settings: "Settings",
    custom_prompt: str,
    title: str,
    category: str,
) -> str:
    """
    Take a raw user-supplied prompt and rewrite it into a tight, photorealistic
    scene description optimised for SD-Turbo.

    - Preserves the user's intent while adding photorealistic quality keywords
    - Strips any text / sign / logo requests (SD-Turbo ignores them anyway)
    - Falls back to the raw prompt + quality suffix if Ollama is unavailable
    """
    try:
        from openai import AsyncOpenAI

        client = AsyncOpenAI(
            base_url=settings.ollama_base_url,
            api_key="ollama",
        )
        user_msg = (
            "You are a visual art director. Rewrite the user prompt below into a "
            "SHORT photorealistic scene description (max 25 words) for an AI image "
            "generator (SD-Turbo).\n\n"
            f"Event: {title} ({category})\n"
            f"User prompt: {custom_prompt}\n\n"
            "Rules:\n"
            "• Keep the user's creative intent but make it more atmospheric and detailed\n"
            "• Must be photorealistic — no cartoon, anime, illustration, or painting\n"
            "• NO text, signs, watermarks, logos, or legible faces\n"
            "• Add lighting, atmosphere, and mood details\n"
            "Return ONLY the rewritten scene description, nothing else."
        )
        resp = await asyncio.wait_for(
            client.chat.completions.create(
                model=settings.ollama_model,
                messages=[{"role": "user", "content": user_msg}],
                max_tokens=60,
                temperature=0.5,
            ),
            timeout=12.0,
        )
        raw    = resp.choices[0].message.content.strip().strip('"\'')
        visual = raw.split("\n")[0].lstrip("*-• ").strip()[:200]
        if "no text" not in visual.lower():
            visual += ", no text"
        logger.info("Rewritten custom prompt: %r", visual)
        return visual
    except Exception as exc:
        logger.warning("Custom prompt rewrite skipped (%s) — using raw prompt", exc)
        clean = custom_prompt.strip().rstrip(".,")
        return f"{clean}, photorealistic, professional photography, dramatic lighting, no text, no signs"


async def _build_visual_prompt(
    settings: "Settings",
    title: str,
    category: str,
    venue: str,
    city: str,
    description: str,
) -> str:
    """
    Ask the local Ollama LLM to craft a concise, photorealistic visual-scene
    description for SD-Turbo.  Falls back to _template_prompt() on any error
    (Ollama not running, timeout, etc.) so image gen always proceeds.
    """
    try:
        from openai import AsyncOpenAI

        client = AsyncOpenAI(
            base_url=settings.ollama_base_url,
            api_key="ollama",
        )
        user_msg = (
            "You are a visual art director for event posters.\n"
            "Write a SHORT photorealistic scene description (max 20 words) "
            "for an AI image generator based on this event.\n\n"
            f"Title: {title}\n"
            f"Type: {category}\n"
            f"Venue: {', '.join(p for p in [venue, city] if p)}\n"
            f"About: {description}\n\n"
            "Rules: describe the physical setting, atmosphere and mood only. "
            "NO text, signs, logos or faces. Return ONLY the scene description."
        )
        resp = await asyncio.wait_for(
            client.chat.completions.create(
                model=settings.ollama_model,
                messages=[{"role": "user", "content": user_msg}],
                max_tokens=50,
                temperature=0.7,
            ),
            timeout=12.0,
        )
        raw = resp.choices[0].message.content.strip().strip('"\'')
        # Keep only the first line; strip any leading bullets/labels
        visual = raw.split("\n")[0].lstrip("*-• ").strip()[:200]
        if "no text" not in visual.lower():
            visual += ", no text"
        logger.info("Ollama visual prompt: %r", visual)
        return visual
    except Exception as exc:
        logger.warning("Ollama prompt gen skipped (%s) — using template", exc)
        return _template_prompt(title, category, venue, city, description)


# ── Font helpers ───────────────────────────────────────────────────────────────

_FONT_CACHE: dict[tuple, object] = {}


def _font(size: int, bold: bool = False):
    from PIL import ImageFont

    key = (size, bold)
    if key in _FONT_CACHE:
        return _FONT_CACHE[key]

    candidates: list[tuple[str, int]] = (
        [
            ("/System/Library/Fonts/Supplemental/Futura.ttc",     2),   # Futura Bold
            ("/System/Library/Fonts/Helvetica.ttc",               1),   # Helvetica Bold
            ("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 0),
        ] if bold else [
            ("/System/Library/Fonts/Helvetica.ttc",               0),
            ("/System/Library/Fonts/Supplemental/Arial.ttf",      0),
        ]
    )
    for path, idx in candidates:
        if os.path.exists(path):
            try:
                f = ImageFont.truetype(path, size, index=idx)
                _FONT_CACHE[key] = f
                return f
            except Exception:
                pass
    try:
        f = ImageFont.load_default(size=size)
    except TypeError:
        f = ImageFont.load_default()
    _FONT_CACHE[key] = f
    return f


# ── Poster layout ──────────────────────────────────────────────────────────────

_PAD        = 22
_TITLE_Y    = 288    # title block starts here
_SEP_Y      = 408    # thin white separator
_INFO_Y     = 422    # date line
# venue line  = _INFO_Y + 22 = 444
# description = _INFO_Y + 44 = 466
_GRAD_START = 0.28   # gradient begins at this fraction of image height


def _format_date(start_at: str) -> str:
    if not start_at:
        return ""
    try:
        dt = datetime.fromisoformat(start_at.replace("Z", "+00:00"))
        try:
            return dt.strftime("%-d %b %Y  ·  %-I:%M %p")
        except ValueError:
            return dt.strftime("%d %b %Y  ·  %I:%M %p")
    except Exception:
        return start_at[:10]


def _wrap_title(draw, text: str, font, max_w: int) -> list[str]:
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
        candidate = (current + " " + word).strip()
        bb = draw.textbbox((0, 0), candidate, font=font)
        if bb[2] - bb[0] <= max_w:
            current = candidate
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines or [text]


def _compose_poster(
    bg,
    *,
    title: str,
    category: str,
    venue: str,
    city: str,
    start_at: str,
    description: str,
) -> "Image":
    from PIL import Image, ImageDraw

    img  = bg.convert("RGBA").copy()
    W, H = img.size

    # ── 1. Dark gradient overlay (text-readability band) ─────────────────
    # Only the lower ~72 % darkens — the top still shows the real scene.
    grad = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd   = ImageDraw.Draw(grad)
    for y in range(H):
        t     = max(0.0, (y / H - _GRAD_START) / (1.0 - _GRAD_START))
        alpha = int(min(1.0, t ** 1.15) * 205)   # top of scene stays visible
        gd.line([(0, y), (W - 1, y)], fill=(0, 0, 0, alpha))
    img = Image.alpha_composite(img, grad)

    # ── 2. Top accent bar (category colour, 4 px) ─────────────────────────
    r, g, b = _CATEGORY_COLOR.get(category.upper(), (71, 85, 105))
    bar = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(bar).rectangle([0, 0, W, 4], fill=(r, g, b, 255))
    img = Image.alpha_composite(img, bar)

    draw = ImageDraw.Draw(img)

    # ── 3. Category badge (top-left pill) ────────────────────────────────
    badge_font = _font(11, bold=True)
    cat_label  = category.upper()
    bx, by     = _PAD, 14
    bb         = draw.textbbox((0, 0), cat_label, font=badge_font)
    bw, bh     = (bb[2] - bb[0]) + 22, 22

    pill = Image.new("RGBA", (bw, bh), (0, 0, 0, 0))
    ImageDraw.Draw(pill).rounded_rectangle(
        [0, 0, bw - 1, bh - 1], radius=11, fill=(r, g, b, 225)
    )
    img.alpha_composite(pill, (bx, by))
    draw = ImageDraw.Draw(img)
    draw.text((bx + bw // 2, by + bh // 2), cat_label,
              font=badge_font, fill=(255, 255, 255, 255), anchor="mm")

    # ── 4. EventHub brand (top-right) ────────────────────────────────────
    draw.text((W - _PAD, 19), "EventHub", font=_font(11),
              fill=(255, 255, 255, 130), anchor="ra")

    # ── 5. Title (word-wrapped, up to 3 lines) ───────────────────────────
    tf   = _font(30, bold=True)
    tf2  = _font(24, bold=True)
    mw   = W - _PAD * 2

    lines = _wrap_title(draw, title.upper(), tf, mw)
    if len(lines) > 3:
        lines = _wrap_title(draw, title.upper(), tf2, mw)
        tf    = tf2
    lh = 36 if tf is _font(30, bold=True) else 30

    for i, line in enumerate(lines[:3]):
        draw.text((_PAD, _TITLE_Y + i * lh), line,
                  font=tf, fill=(255, 255, 255, 255))

    # ── 6. Separator line ────────────────────────────────────────────────
    sep = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sep).line(
        [(_PAD, _SEP_Y), (W - _PAD, _SEP_Y)],
        fill=(255, 255, 255, 75), width=1,
    )
    img  = Image.alpha_composite(img, sep)
    draw = ImageDraw.Draw(img)

    # ── 7. Date & venue lines ────────────────────────────────────────────
    info_font = _font(13)
    date_str  = _format_date(start_at)
    loc_str   = ",  ".join(p for p in [venue, city] if p)

    if date_str:
        draw.text((_PAD, _INFO_Y),
                  f"▸  {date_str}",
                  font=info_font, fill=(215, 215, 230, 255))
    if loc_str:
        draw.text((_PAD, _INFO_Y + 22),
                  f"▸  {loc_str}",
                  font=info_font, fill=(215, 215, 230, 255))

    # ── 8. Description tagline (1 line, truncated) ───────────────────────
    if description:
        tag_font = _font(12)
        tagline  = description.strip().split("\n")[0]   # first line only
        # Truncate to fit within poster width
        while tagline:
            bb = draw.textbbox((0, 0), tagline, font=tag_font)
            if bb[2] - bb[0] <= mw:
                break
            # Trim last word and add ellipsis
            parts = tagline.rsplit(" ", 1)
            if len(parts) == 1:
                tagline = tagline[:-1]
            else:
                tagline = parts[0] + "…"
        if tagline:
            draw.text((_PAD, _INFO_Y + 46),
                      tagline,
                      font=tag_font, fill=(180, 185, 200, 220))

    return img.convert("RGB")


# ── Device helpers ─────────────────────────────────────────────────────────────

def _best_device() -> str:
    import torch
    if torch.cuda.is_available():
        return "cuda"
    mps = getattr(torch.backends, "mps", None)
    if mps is not None and mps.is_available():
        return "mps"
    return "cpu"


def _dtype_for(device: str):
    import torch
    return torch.float16 if device == "cuda" else torch.float32


# ── Service ────────────────────────────────────────────────────────────────────

class ImageGenService:
    def __init__(self, settings: "Settings") -> None:
        self._settings = settings
        self._pipe:   object | None = None
        self._device: str   | None = None
        self._lock  = threading.Lock()

    # ── public ────────────────────────────────────────────────────────────

    async def generate(
        self,
        title: str,
        category: str,
        venue: str        = "",
        city: str         = "",
        start_at: str     = "",
        description: str  = "",
        count: int        = 4,
        custom_prompt: str | None = None,
    ) -> list[str]:
        """Generate *count* event poster images as base64-encoded JPEGs.

        When *custom_prompt* is supplied the LLM rewrites the user's raw text
        into an SD-Turbo-optimised scene description.  Otherwise the prompt is
        derived automatically from the event's fields (title, category, etc.).
        """
        count = min(max(count, 1), 4)

        # Build the visual prompt — either from the user's raw text or from
        # the event fields, whichever path was requested.
        if custom_prompt and custom_prompt.strip():
            bg_prompt = await _rewrite_custom_prompt(
                self._settings, custom_prompt.strip(), title, category
            )
            logger.info(
                "Poster gen (custom) | count=%d  prompt=%r  title=%r",
                count, bg_prompt[:70], title[:40],
            )
        else:
            bg_prompt = await _build_visual_prompt(
                self._settings, title, category, venue, city, description
            )
            logger.info(
                "Poster gen | count=%d  prompt=%r  title=%r",
                count, bg_prompt[:70], title[:40],
            )

        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(
            None, self._generate_sync,
            bg_prompt, title, category, venue, city, start_at, description, count,
        )

    # ── internals ─────────────────────────────────────────────────────────

    def _flush_device_cache(self) -> None:
        """Flush the PyTorch device allocator cache for the current device."""
        try:
            import torch
            if self._device == "cuda":
                torch.cuda.empty_cache()
            elif self._device == "mps":
                torch.mps.empty_cache()
        except Exception:
            pass

    def _unload_pipeline(self) -> None:
        """
        Destroy the SD pipeline and reclaim RAM/VRAM completely.

        Called after every generation batch (success OR error) so that the
        ~2 GB model weights are released rather than sitting idle until the
        next request.  The model cache on disk means the next load is fast
        (~2–5 s) even though the weights are gone from memory.
        """
        if self._pipe is None:
            return
        try:
            # Move weights back to CPU first so the device allocator can be
            # flushed cleanly below.
            if self._device in ("mps", "cuda"):
                try:
                    self._pipe.to("cpu")  # type: ignore[attr-defined]
                except Exception:
                    pass
            del self._pipe
            self._pipe = None
            gc.collect()
            self._flush_device_cache()
            logger.info("Pipeline unloaded — memory released  device=%s", self._device)
        except Exception as exc:
            logger.warning("Pipeline unload error (non-fatal): %s", exc)

    def _ensure_pipeline(self) -> None:
        if self._pipe is not None:
            return
        try:
            import torch
            from diffusers import AutoPipelineForText2Image
        except ImportError as exc:
            raise RuntimeError(
                "Image generation dependencies missing. "
                'Install:  pip install "diffusers>=0.30" "accelerate>=0.30" Pillow'
            ) from exc

        model_id  = self._settings.image_gen_model
        cache_dir = str(self._settings.local_embedding_cache.parent / "diffusers")
        device    = _best_device()
        dtype     = _dtype_for(device)

        logger.info("Loading '%s'  device=%s  dtype=%s …", model_id, device, dtype)
        t0   = time.time()
        pipe = AutoPipelineForText2Image.from_pretrained(
            model_id, torch_dtype=dtype,
            low_cpu_mem_usage=True, cache_dir=cache_dir,
        )
        pipe = pipe.to(device)
        if hasattr(pipe, "safety_checker") and pipe.safety_checker is not None:
            pipe.safety_checker = None  # type: ignore[assignment]
        pipe.enable_attention_slicing(slice_size=1)
        if hasattr(pipe, "vae") and hasattr(pipe.vae, "enable_slicing"):
            pipe.vae.enable_slicing()

        self._pipe   = pipe
        self._device = device
        logger.info("Pipeline ready  device=%s  %.1fs", device, time.time() - t0)

    def _generate_sync(
        self,
        bg_prompt: str,
        title: str,
        category: str,
        venue: str,
        city: str,
        start_at: str,
        description: str,
        count: int,
    ) -> list[str]:
        images_b64: list[str] = []

        with self._lock:
            try:
                self._ensure_pipeline()

                for i in range(count):
                    t = time.time()

                    result = self._pipe(          # type: ignore[call-arg]
                        prompt=bg_prompt,
                        negative_prompt=_NEGATIVE_PROMPT,
                        num_inference_steps=self._settings.image_gen_steps,
                        guidance_scale=0.0,
                        num_images_per_prompt=1,
                        height=_IMG_H,
                        width=_IMG_W,
                    )
                    bg = result.images[0]
                    del result
                    # Free intermediate activation tensors immediately
                    gc.collect()
                    self._flush_device_cache()

                    poster = _compose_poster(
                        bg,
                        title=title,
                        category=category,
                        venue=venue,
                        city=city,
                        start_at=start_at,
                        description=description,
                    )

                    buf = io.BytesIO()
                    poster.save(buf, format="JPEG", quality=90, optimize=True)
                    images_b64.append(base64.b64encode(buf.getvalue()).decode())
                    logger.debug("  poster %d/%d  %.1fs  %d KB",
                                 i + 1, count, time.time() - t, len(buf.getvalue()) // 1024)
                    del bg, poster, buf
                    gc.collect()

            finally:
                # Always unload the pipeline after the batch — success or error.
                # This releases the ~2 GB model from RAM/VRAM so it doesn't
                # accumulate across back-to-back requests.
                self._unload_pipeline()

        return images_b64
