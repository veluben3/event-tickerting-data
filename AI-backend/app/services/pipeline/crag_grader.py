"""Steps 7+8: CRAG Grader — grade results and route based on quality."""
from __future__ import annotations

import logging
from typing import Any

logger = logging.getLogger(__name__)

# Grade constants
GRADE_RELEVANT = "relevant"
GRADE_AMBIGUOUS = "ambiguous"
GRADE_IRRELEVANT = "irrelevant"

# Answer quality constants
QUALITY_GOOD = "good"
QUALITY_AMBIGUOUS = "ambiguous"
QUALITY_NO_RESULTS = "no_results"


class CRAGGrader:
    """Grade retrieved results and determine answer quality routing."""

    def grade_results(self, items: list[Any]) -> list[Any]:
        """Assign a ``grade`` field to each SearchResult based on LLM relevance_score.

        The ``score`` field on each item at this point has been blended by the
        reranker (30% vector + 70% LLM).  We use it as a proxy for relevance:

        - score >= 0.55 → "relevant"
        - score >= 0.22 → "ambiguous"
        - score <  0.22 → "irrelevant"
        """
        for item in items:
            s = item.score
            if s >= 0.55:
                item.grade = GRADE_RELEVANT
            elif s >= 0.22:
                item.grade = GRADE_AMBIGUOUS
            else:
                item.grade = GRADE_IRRELEVANT

        # Filter out irrelevant results
        graded = [i for i in items if i.grade != GRADE_IRRELEVANT]
        logger.debug(
            "CRAGGrader: %d total, %d kept (relevant/ambiguous)",
            len(items),
            len(graded),
        )
        return graded

    def determine_quality(self, items: list[Any]) -> str:
        """Return the answer quality label for the graded result set.

        - QUALITY_GOOD       — at least one "relevant" result
        - QUALITY_AMBIGUOUS  — all kept results are "ambiguous"
        - QUALITY_NO_RESULTS — no results at all
        """
        if not items:
            return QUALITY_NO_RESULTS

        if any(getattr(i, "grade", GRADE_AMBIGUOUS) == GRADE_RELEVANT for i in items):
            return QUALITY_GOOD

        return QUALITY_AMBIGUOUS
