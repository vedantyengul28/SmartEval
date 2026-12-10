"""Environment-driven configuration for the SmartEval AI/ML service."""
import os
from pathlib import Path


def _load_dotenv() -> None:
    """Load ``ai-service/.env`` into the process environment (once).

    The service is started with ``uvicorn app.main:app`` (or ``run.py``), neither
    of which reads ``.env`` on its own. Without this every value in ``.env``
    (``OCR_MODEL``, ``PAGE_IMAGE_DIR``, …) would be silently ignored and the
    built-in defaults used instead. Real environment variables win over the
    file, matching standard dotenv semantics.
    """
    path = Path(__file__).resolve().parent.parent / ".env"
    if not path.is_file():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        if not key or key in os.environ:
            continue
        os.environ[key] = value.strip().strip('"').strip("'")


_load_dotenv()


def _flag(name: str, default: str = "true") -> bool:
    return os.getenv(name, default).strip().lower() in {"1", "true", "yes", "on"}


class Settings:
    host: str = os.getenv("AI_HOST", "127.0.0.1")
    port: int = int(os.getenv("AI_PORT", "8000"))

    ocr_model: str = os.getenv("OCR_MODEL", "microsoft/trocr-large-handwritten")
    # Roll numbers / student IDs are read reliably by the small trunk, whereas
    # the large model confuses alphanumeric codes (it reads "21BCS0001" as
    # "21BC50001"). It is invoked only for lines that look like they carry an
    # ID, so the prose handled by the large model is unaffected.
    ocr_id_model: str = os.getenv("OCR_ID_MODEL", "microsoft/trocr-small-handwritten")
    ocr_enabled: bool = _flag("OCR_ENABLED", "true")

    sbert_model: str = os.getenv("SBERT_MODEL", "sentence-transformers/all-MiniLM-L6-v2")
    semantic_enabled: bool = _flag("SEMANTIC_ENABLED", "true")

    concept_threshold: float = float(os.getenv("CONCEPT_THRESHOLD", "0.45"))

    # Optional directory for the per-page PNGs produced while splitting a bulk
    # answer-sheet PDF. When set, ``/ocr`` persists one image per page and
    # returns their paths so the Node backend can store and stream the original
    # scanned pages to staff/teachers. When empty, no images are written.
    page_image_dir: str = os.getenv("PAGE_IMAGE_DIR", "").strip()

    judge0_url: str = os.getenv("JUDGE0_URL", "").strip()
    judge0_api_key: str = os.getenv("JUDGE0_API_KEY", "").strip()


settings = Settings()
