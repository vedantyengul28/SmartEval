"""Lazy, thread-safe loaders for the TrOCR and SBERT models.

Models are only loaded the first time an endpoint needs them, so the service
starts instantly and a missing/failed model only disables its own capability
instead of crashing the whole process. Every loader records the last error so
`/health` can report the true availability instead of pretending.
"""
from __future__ import annotations

import threading
from typing import Any, Optional

import numpy as np
import torch

from .config import settings

_lock = threading.Lock()

_sbert_tokenizer: Optional[Any] = None
_sbert_model: Optional[Any] = None
_sbert_error: Optional[str] = None

_ocr_processor: Optional[Any] = None
_ocr_model: Optional[Any] = None
_ocr_error: Optional[str] = None

_ocr_id_processor: Optional[Any] = None
_ocr_id_model: Optional[Any] = None
_ocr_id_error: Optional[str] = None


# --------------------------------------------------------------------- SBERT


def load_sbert() -> None:
    """Load the sentence-embedding model on first use."""
    global _sbert_tokenizer, _sbert_model, _sbert_error
    if _sbert_model is not None or _sbert_error is not None:
        return
    with _lock:
        if _sbert_model is not None or _sbert_error is not None:
            return
        try:
            from transformers import AutoModel, AutoTokenizer

            _sbert_tokenizer = AutoTokenizer.from_pretrained(settings.sbert_model)
            _sbert_model = AutoModel.from_pretrained(settings.sbert_model)
            _sbert_model.eval()
        except Exception as exc:  # pragma: no cover - depends on the host
            _sbert_error = f"{type(exc).__name__}: {exc}"


def sbert_ready() -> bool:
    return _sbert_model is not None


def sbert_error() -> Optional[str]:
    return _sbert_error


def embed(texts: list[str]) -> np.ndarray:
    """Mean-pooled, L2-normalised SBERT embeddings for a batch of strings."""
    load_sbert()
    if _sbert_model is None or _sbert_tokenizer is None:
        raise RuntimeError(_sbert_error or "SBERT model is not available.")

    encoded = _sbert_tokenizer(
        texts, padding=True, truncation=True, max_length=256, return_tensors="pt"
    )
    with torch.no_grad():
        output = _sbert_model(**encoded)
    mask = encoded["attention_mask"].unsqueeze(-1).expand(output.last_hidden_state.size()).float()
    summed = torch.sum(output.last_hidden_state * mask, dim=1)
    counts = torch.clamp(mask.sum(dim=1), min=1e-9)
    pooled = summed / counts
    pooled = torch.nn.functional.normalize(pooled, p=2, dim=1)
    return pooled.cpu().numpy()


def cosine(a: np.ndarray, b: np.ndarray) -> float:
    return float(np.clip(np.dot(a, b), -1.0, 1.0))


# ----------------------------------------------------------------------- OCR


def load_ocr() -> None:
    """Load TrOCR on first use."""
    global _ocr_processor, _ocr_model, _ocr_error
    if _ocr_model is not None or _ocr_error is not None:
        return
    with _lock:
        if _ocr_model is not None or _ocr_error is not None:
            return
        try:
            from transformers import TrOCRProcessor, VisionEncoderDecoderModel

            _ocr_processor = TrOCRProcessor.from_pretrained(settings.ocr_model)
            _ocr_model = VisionEncoderDecoderModel.from_pretrained(settings.ocr_model)
            _ocr_model.eval()
        except Exception as exc:  # pragma: no cover - depends on the host
            _ocr_error = f"{type(exc).__name__}: {exc}"


def ocr_ready() -> bool:
    return _ocr_model is not None


def ocr_error() -> Optional[str]:
    return _ocr_error


def ocr_processor_model():
    load_ocr()
    if _ocr_model is None or _ocr_processor is None:
        raise RuntimeError(_ocr_error or "OCR model is not available.")
    return _ocr_processor, _ocr_model


def load_ocr_id() -> None:
    """Load the small TrOCR trunk used to re-read roll numbers / student IDs."""
    global _ocr_id_processor, _ocr_id_model, _ocr_id_error
    if _ocr_id_model is not None or _ocr_id_error is not None:
        return
    with _lock:
        if _ocr_id_model is not None or _ocr_id_error is not None:
            return
        try:
            from transformers import TrOCRProcessor, VisionEncoderDecoderModel

            _ocr_id_processor = TrOCRProcessor.from_pretrained(settings.ocr_id_model)
            _ocr_id_model = VisionEncoderDecoderModel.from_pretrained(settings.ocr_id_model)
            _ocr_id_model.eval()
        except Exception as exc:  # pragma: no cover - depends on the host
            _ocr_id_error = f"{type(exc).__name__}: {exc}"


def ocr_id_processor_model():
    """Return the ID trunk, or ``None`` when it is unavailable.

    Callers fall back to the primary model's reading, so an ID-trunk failure
    never takes OCR down.
    """
    load_ocr_id()
    if _ocr_id_model is None or _ocr_id_processor is None:
        return None
    return _ocr_id_processor, _ocr_id_model
