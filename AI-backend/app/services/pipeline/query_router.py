"""Step 4: QueryRouter — classify query intent using fast heuristics."""
from __future__ import annotations

import re

# Intent constants
INTENT_EVENT_SEARCH = "event_search"
INTENT_EVENT_INFO = "event_info"
INTENT_CASUAL = "casual"
INTENT_OUT_OF_SCOPE = "out_of_scope"

# Greetings / casual short messages
_CASUAL_PATTERNS = [
    r"^\s*(hi|hello|hey|howdy|sup|yo|hiya)\b",
    r"^\s*thank(s| you)\b",
    r"^\s*(bye|goodbye|see\s+you)\b",
    r"^\s*(ok|okay|cool|great|awesome|nice)\s*[!.]?\s*$",
]

# Topics clearly outside event discovery
_OUT_OF_SCOPE_PATTERNS = [
    r"\b(weather|forecast|temperature|rain|sunny)\b",
    r"\b(recipe|cook(ing)?|ingredient|bake|baking)\b",
    r"\b(stock\s+market|crypto|bitcoin|invest(ment|ing)?)\b",
    r"\b(medical|doctor|diagnos|symptom|prescription)\b",
    r"\b(homework|essay|math|calculus|algebra)\b",
    r"\b(news|headline|politic(s|al)?|election)\b",
    r"\b(translate|translation|language\s+learning)\b",
]

# Signals that the user wants details on a specific known event
_EVENT_INFO_PATTERNS = [
    r"\btell\s+me\s+about\b",
    r"\bdetails?\s+(of|about|on)\b",
    r"\binfo(rmation)?\s+(about|on)\b",
    r"\bwhat\s+is\b.{0,40}\bevent\b",
    r"\bwhen\s+is\b.{0,40}\bevent\b",
    r"\bwhere\s+is\b.{0,40}\bevent\b",
]

_CASUAL_RE = [re.compile(p, re.IGNORECASE) for p in _CASUAL_PATTERNS]
_OUT_OF_SCOPE_RE = [re.compile(p, re.IGNORECASE) for p in _OUT_OF_SCOPE_PATTERNS]
_EVENT_INFO_RE = [re.compile(p, re.IGNORECASE) for p in _EVENT_INFO_PATTERNS]


class QueryRouter:
    """Classify a query into one of four intents using regex heuristics."""

    def route(self, query: str) -> str:
        """Return the intent string for *query*."""
        stripped = query.strip()

        # Very short queries are likely casual greetings
        if len(stripped) <= 3:
            return INTENT_CASUAL

        for pattern in _CASUAL_RE:
            if pattern.search(stripped):
                return INTENT_CASUAL

        for pattern in _OUT_OF_SCOPE_RE:
            if pattern.search(stripped):
                return INTENT_OUT_OF_SCOPE

        for pattern in _EVENT_INFO_RE:
            if pattern.search(stripped):
                return INTENT_EVENT_INFO

        return INTENT_EVENT_SEARCH
