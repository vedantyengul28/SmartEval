"""SmartEval AI/ML service (FastAPI).

Capabilities:
  * POST /ocr             — TrOCR handwriting/printed text extraction
  * POST /evaluate/text   — SBERT semantic scoring + rubric breakdown + feedback
  * POST /evaluate/code   — real execution of programming answers (Judge0 or local)
  * GET  /health          — honest report of which models/engines are available

The service never fabricates results: when a model or executor is not
available the corresponding endpoint returns HTTP 503 and the Node backend
surfaces AI_UNAVAILABLE to the caller.
"""
from __future__ import annotations

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from . import models
from .code_eval import ExecutionUnavailable, _judge0_available, evaluate_code
from .config import settings
from .ocr import PdfError, run_ocr
from .schemas import (
    CodeEvalRequest,
    CodeEvalResponse,
    OcrResponse,
    TextEvalRequest,
    TextEvalResponse,
)
from .semantic import evaluate_text

app = FastAPI(title="SmartEval AI/ML Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "models": {
            "ocr": {
                "name": settings.ocr_model,
                "enabled": settings.ocr_enabled,
                "loaded": models.ocr_ready(),
                "error": models.ocr_error(),
            },
            "semantic": {
                "name": settings.sbert_model,
                "enabled": settings.semantic_enabled,
                "loaded": models.sbert_ready(),
                "error": models.sbert_error(),
            },
            "judge0": {"url": settings.judge0_url or None, "available": _judge0_available()},
        },
    }


@app.post("/ocr", response_model=OcrResponse)
async def ocr(
    file: UploadFile = File(...),
    page_token: str | None = Form(default=None),
    page_dir: str | None = Form(default=None),
) -> OcrResponse:
    if not settings.ocr_enabled:
        raise HTTPException(status_code=503, detail="OCR is disabled on this service.")
    data = await file.read()
    if not data:
        raise HTTPException(status_code=422, detail="The uploaded file is empty.")
    try:
        return run_ocr(data, file.filename or "upload.png", page_token, page_dir)
    except PdfError as exc:
        # Corrupted / password-protected PDF: a client-side file problem, not a
        # model outage. 422 tells the backend to show the exact message.
        raise HTTPException(status_code=422, detail=f"{exc.code}: {exc}")
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=f"OCR model unavailable: {exc}")


@app.post("/evaluate/text", response_model=TextEvalResponse)
def evaluate_text_endpoint(payload: TextEvalRequest) -> TextEvalResponse:
    if not settings.semantic_enabled:
        raise HTTPException(status_code=503, detail="Semantic evaluation is disabled.")
    try:
        return evaluate_text(payload)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=f"Semantic model unavailable: {exc}")


@app.post("/evaluate/code", response_model=CodeEvalResponse)
def evaluate_code_endpoint(payload: CodeEvalRequest) -> CodeEvalResponse:
    try:
        return evaluate_code(payload)
    except ExecutionUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc))


def run() -> None:  # pragma: no cover - manual entry point
    import uvicorn

    uvicorn.run("app.main:app", host=settings.host, port=settings.port, reload=False)


if __name__ == "__main__":  # pragma: no cover
    run()
