"""Semantic evaluation of free-text answers.

Pipeline (all steps use real SBERT embeddings — nothing is fabricated):

1. Embed the model answer and the student answer; cosine similarity is the
   baseline match quality.
2. Embed every expected concept and match it against the whole answer and its
   sentences; a concept counts as covered when the best cosine similarity
   clears `CONCEPT_THRESHOLD`.
3. Combine similarity, concept coverage and keyword presence into a score
   ratio, damped for very short answers.
4. If the question has a rubric, distribute marks per criterion using the
   criterion's own relevance to the answer.
5. Emit matched/missing concepts, a confidence and a human-readable rationale.
"""
from __future__ import annotations

import re

import numpy as np

from .config import settings
from .feedback import text_feedback
from .models import cosine, embed
from .schemas import RubricScoreOut, TextEvalRequest, TextEvalResponse

_SENT_SPLIT = re.compile(r"(?<=[.!?;\n])\s+")
_WORD = re.compile(r"[A-Za-z0-9']+")


def _sentences(text: str) -> list[str]:
    parts = [s.strip() for s in _SENT_SPLIT.split(text or "") if s.strip()]
    return parts or ([text.strip()] if text.strip() else [])


def _word_count(text: str) -> int:
    return len(_WORD.findall(text or ""))


def evaluate_text(req: TextEvalRequest) -> TextEvalResponse:
    answer = (req.answerText or "").strip()
    model = (req.modelAnswer or "").strip()
    max_marks = float(req.maxMarks or 0.0)
    concepts = [c.strip() for c in req.expectedConcepts if c and c.strip()]
    keywords = [k.strip().lower() for k in req.keywords if k and k.strip()]
    rubric = list(req.rubric or [])

    if not answer:
        return TextEvalResponse(
            suggestedMarks=0.0,
            maxMarks=max_marks,
            confidence=0.99,
            similarity=0.0,
            matchedConcepts=[],
            missingConcepts=concepts,
            feedback="No answer was submitted for this question.",
            rubric=[
                RubricScoreOut(
                    criterionId=c.criterionId,
                    criteria=c.criteria,
                    maxMarks=float(c.marks),
                    score=0.0,
                    comment="No answer submitted.",
                )
                for c in rubric
            ],
            model=settings.sbert_model,
        )

    answer_sentences = _sentences(answer)

    # ---- embeddings (single batch for efficiency) --------------------------
    concept_texts = concepts
    rubric_texts = [c.criteria for c in rubric]
    batch = [model or answer] + [answer] + answer_sentences + concept_texts + rubric_texts
    vectors = embed(batch)

    model_vec = vectors[0]
    answer_vec = vectors[1]
    sent_start = 2
    sent_vecs = vectors[sent_start:sent_start + len(answer_sentences)]
    concept_start = sent_start + len(answer_sentences)
    concept_vecs = vectors[concept_start:concept_start + len(concept_texts)]
    rubric_start = concept_start + len(concept_texts)
    rubric_vecs = vectors[rubric_start:rubric_start + len(rubric_texts)]

    similarity = max(0.0, cosine(model_vec, answer_vec))

    # ---- concept coverage --------------------------------------------------
    matched: list[str] = []
    missing: list[str] = []
    for concept, vec in zip(concepts, concept_vecs):
        whole = cosine(vec, answer_vec)
        best = whole
        for sent in sent_vecs:
            best = max(best, cosine(vec, sent))
        if best >= settings.concept_threshold:
            matched.append(concept)
        else:
            missing.append(concept)

    total_concepts = len(concepts)
    coverage = (len(matched) / total_concepts) if total_concepts else 0.0

    # ---- keyword presence --------------------------------------------------
    answer_lower = answer.lower()
    if keywords:
        hits = sum(1 for k in keywords if k in answer_lower)
        keyword_ratio = hits / len(keywords)
    else:
        keyword_ratio = 0.0

    # ---- length damping ----------------------------------------------------
    model_words = _word_count(model)
    answer_words = _word_count(answer)
    reference = max(15, int(model_words * 0.5)) if model_words else 20
    length_factor = min(1.0, answer_words / reference)

    # ---- base ratio --------------------------------------------------------
    if total_concepts:
        base = 0.5 * similarity + 0.4 * coverage + 0.1 * keyword_ratio
    else:
        base = 0.75 * similarity + 0.25 * keyword_ratio
    base = float(np.clip(base * (0.7 + 0.3 * length_factor), 0.0, 1.0))

    # ---- rubric scoring ----------------------------------------------------
    rubric_out: list[RubricScoreOut] = []
    if rubric:
        for criterion, vec in zip(rubric, rubric_vecs):
            crit_sim = cosine(vec, answer_vec)
            for sent in sent_vecs:
                crit_sim = max(crit_sim, cosine(vec, sent))
            crit_ratio = float(np.clip(base * (0.6 + 0.4 * crit_sim), 0.0, 1.0))
            marks = float(criterion.marks or 0.0)
            score = round(marks * crit_ratio, 1)
            comment = (
                "Well addressed."
                if crit_ratio >= 0.7
                else "Partly addressed."
                if crit_ratio >= 0.35
                else "Weakly addressed or missing."
            )
            rubric_out.append(
                RubricScoreOut(
                    criterionId=criterion.criterionId,
                    criteria=criterion.criteria,
                    maxMarks=marks,
                    score=score,
                    comment=comment,
                )
            )
        suggested = round(sum(r.score for r in rubric_out), 1)
        suggested = min(suggested, max_marks)
    else:
        suggested = round(max_marks * base, 1)

    # ---- confidence --------------------------------------------------------
    if total_concepts:
        confidence = 0.5 * similarity + 0.5 * coverage
    else:
        confidence = 0.35 + 0.6 * similarity
    confidence = float(np.clip(confidence * (0.6 + 0.4 * length_factor), 0.0, 0.95))

    return TextEvalResponse(
        suggestedMarks=float(suggested),
        maxMarks=max_marks,
        confidence=round(float(confidence), 4),
        similarity=round(float(similarity), 4),
        matchedConcepts=matched,
        missingConcepts=missing,
        feedback=text_feedback(similarity, matched, missing, coverage),
        rubric=rubric_out,
        model=settings.sbert_model,
    )
