"""Request/response contracts shared with the Node backend."""
from __future__ import annotations

from typing import List, Optional

from pydantic import BaseModel, Field


class RubricCriterion(BaseModel):
    criterionId: Optional[str] = None
    criteria: str = ""
    marks: float = 0.0


class TextEvalRequest(BaseModel):
    questionText: str = ""
    modelAnswer: str = ""
    answerText: str = ""
    expectedConcepts: List[str] = Field(default_factory=list)
    keywords: List[str] = Field(default_factory=list)
    rubric: List[RubricCriterion] = Field(default_factory=list)
    maxMarks: float = 0.0


class RubricScoreOut(BaseModel):
    criterionId: Optional[str] = None
    criteria: str
    maxMarks: float
    score: float
    comment: str = ""


class TextEvalResponse(BaseModel):
    suggestedMarks: float
    maxMarks: float
    confidence: float
    similarity: float
    matchedConcepts: List[str]
    missingConcepts: List[str]
    feedback: str
    rubric: List[RubricScoreOut]
    model: str


class TestCaseIn(BaseModel):
    label: str = ""
    input: str = ""
    expectedOutput: str = ""
    isHidden: bool = False


class CodeEvalRequest(BaseModel):
    language: str = "python"
    sourceCode: str = ""
    testCases: List[TestCaseIn] = Field(default_factory=list)
    maxMarks: float = 0.0


class TestResultOut(BaseModel):
    label: str
    passed: bool
    runtimeMs: int
    isHidden: bool = False
    detail: str = ""


class CodeEvalResponse(BaseModel):
    suggestedMarks: float
    maxMarks: float
    confidence: float
    passed: int
    total: int
    testResults: List[TestResultOut]
    feedback: str
    engine: str


class OcrResponse(BaseModel):
    text: str
    confidence: float
    engine: str
    pages: int = 1
    lines: List[str] = Field(default_factory=list)
    # Per-page granularity: one transcript / confidence per rasterised page so
    # the backend can detect a roll number per page and group pages per student.
    page_texts: List[str] = Field(default_factory=list)
    page_confidences: List[float] = Field(default_factory=list)
    # Paths of the page images written to ``PAGE_IMAGE_DIR`` (empty when unset).
    page_images: List[str] = Field(default_factory=list)
