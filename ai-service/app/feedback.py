"""Feedback text builders. Kept separate so both the semantic and code paths
produce a consistent, human-readable rationale for every AI suggestion."""
from __future__ import annotations


def _pct(value: float) -> str:
    return f"{round(value * 100)}%"


def text_feedback(
    similarity: float,
    matched: list[str],
    missing: list[str],
    coverage: float,
) -> str:
    parts: list[str] = []
    parts.append(f"The answer is {_pct(similarity)} similar to the model answer.")
    if matched:
        parts.append("Covered: " + ", ".join(matched) + ".")
    if missing:
        parts.append("Missing or weak: " + ", ".join(missing) + ".")
    parts.append(f"Concept coverage {_pct(coverage)}.")
    parts.append("Review the suggested marks before approving.")
    return " ".join(parts)


def code_feedback(passed: int, total: int, failed_labels: list[str]) -> str:
    if total == 0:
        return "No test cases were defined; the code could not be scored automatically."
    if passed == total:
        return f"All {total} test cases passed."
    failed = ", ".join(failed_labels) if failed_labels else "some cases"
    return f"{passed}/{total} test cases passed. Failing: {failed}."
