"""Step 11: OutputGuard — validate the generated answer before returning."""
from __future__ import annotations

import re

_FALLBACK_ANSWER = "Here are some events you might enjoy."

_MIN_LEN = 10
_MAX_LEN = 2000

# Injection echoes that should not appear in a clean answer
_INJECTION_ECHO_RE = re.compile(
    r"\b(ignore\s+previous|system\s*:|act\s+as\s+|you\s+are\s+now)\b",
    re.IGNORECASE,
)

# Common English function words — presence of any two is a good heuristic
_ENGLISH_WORDS = {
    "the", "a", "an", "is", "are", "was", "were", "be", "been", "being",
    "have", "has", "had", "do", "does", "did", "will", "would", "shall",
    "should", "may", "might", "must", "can", "could", "of", "in", "on",
    "at", "to", "for", "with", "and", "or", "but", "that", "this", "it",
    "i", "you", "we", "they", "he", "she", "not", "from", "by", "as",
}


def _is_english(text: str) -> bool:
    words = set(re.findall(r"[a-z]+", text.lower()))
    common_hits = words & _ENGLISH_WORDS
    return len(common_hits) >= 2


class OutputGuard:
    """Validate and potentially replace the final generated answer."""

    def check(self, answer: str | None) -> tuple[str, bool]:
        """Return ``(final_answer, passed)`` after validation.

        If *answer* fails any check, return the safe fallback and ``passed=False``.
        """
        if not answer:
            return _FALLBACK_ANSWER, False

        # Length check
        if not (_MIN_LEN <= len(answer) <= _MAX_LEN):
            return _FALLBACK_ANSWER, False

        # Injection echo check
        if _INJECTION_ECHO_RE.search(answer):
            return _FALLBACK_ANSWER, False

        # English language check
        if not _is_english(answer):
            return _FALLBACK_ANSWER, False

        return answer, True
