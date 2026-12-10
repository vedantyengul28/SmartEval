"""Handwriting / printed-text OCR using TrOCR.

A scanned sheet is first split into text lines (horizontal projection), then
each line is transcribed by TrOCR and the per-token probabilities are averaged
into a confidence score. PDFs are rasterised page by page with PyMuPDF. A page
that already carries a digital text layer is read from the PDF verbatim instead
of being re-recognised, which keeps class-sized uploads both fast and exact.
"""
from __future__ import annotations

import io
import re
from pathlib import Path

import numpy as np
import torch
from PIL import Image, ImageOps

from .config import settings
from .models import ocr_id_processor_model, ocr_processor_model
from .schemas import OcrResponse

_PDF_MAGIC = b"%PDF"


class PdfError(RuntimeError):
    """A PDF that cannot be read because it is corrupted or encrypted.

    ``code`` lets the FastAPI layer and the Node backend return an exact,
    actionable message instead of a generic "model unavailable" error.
    """

    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code

# A roll number / student ID. This mirrors the backend's candidate pattern
# (``bulkProcessor.js`` ROLL_RE): an optional letter prefix, a digit run, an
# optional letter run and an optional digit suffix — covering "21BCS0001",
# "2021CSB1104" and "CS21B001" alike. Tokens shorter than ``_ID_MIN_LEN``
# (dates, marks, page numbers) are ignored so the ID-refinement pass only ever
# touches a real roll-number token.
_ROLL_RE = re.compile(r"\b[A-Za-z]{0,5}\d{2,5}[A-Za-z]{0,5}\d{0,6}\b", re.IGNORECASE)
_ID_MIN_LEN = 5


def _id_tokens(text: str) -> list[str]:
    """Roll-number-shaped tokens of ``text``, ignoring short false positives."""
    return [
        token
        for token in _ROLL_RE.findall(text)
        if len(token) >= _ID_MIN_LEN and any(ch.isdigit() for ch in token)
    ]


def _resolve_page_dir(
    page_token: str | None, override_dir: str | None = None
) -> tuple[Path | None, str | None]:
    """Resolve the directory for per-page PNGs, or ``(None, None)`` when off.

    ``override_dir`` (sent by the backend on each request) takes precedence over
    the configured ``PAGE_IMAGE_DIR`` so the caller that streams the scans owns
    their location. Only the safe characters of the caller-supplied token are
    kept so a token can never escape the chosen directory.
    """
    base = (override_dir or settings.page_image_dir or "").strip()
    if not base or not page_token:
        return None, None
    safe = re.sub(r"[^A-Za-z0-9_-]", "", page_token)[:64]
    if not safe:
        return None, None
    directory = Path(base).expanduser().resolve()
    directory.mkdir(parents=True, exist_ok=True)
    return directory, safe



# A page whose embedded text layer holds at least this many non-space
# characters was produced digitally, so its text is read from the PDF instead of
# being re-recognised pixel by pixel. A scanned page has no real text layer (or
# only a stray artefact), falls below this, and is routed through TrOCR.
_MIN_TEXT_LAYER_CHARS = 25


def _has_text_layer(text: str) -> bool:
    """Whether a page's embedded text is substantial enough to trust verbatim."""
    return len(re.sub(r"\s+", "", text or "")) >= _MIN_TEXT_LAYER_CHARS


def _reading_order_text(page) -> str:
    """Return a page's embedded text in visual reading order.

    ``page.get_text()`` emits text blocks in their internal order, which for
    these answer sheets puts the small left-margin question labels ("Q1.", "Q2.")
    at the very end of the page. Re-sorting every line by its y (then x)
    position restores the natural top-to-bottom order, so a label sits
    immediately before the answer it belongs to and the backend can split a
    page into its per-question sections correctly.
    """
    try:
        blocks = page.get_text("dict").get("blocks", [])
    except Exception:  # noqa: BLE001 - fall back to the plain extraction
        return page.get_text() or ""
    lines: list[tuple[float, float, str]] = []
    for block in blocks:
        if block.get("type") != 0:
            continue
        for line in block.get("lines", []):
            text = "".join(span.get("text", "") for span in line.get("spans", []))
            if not text.strip():
                continue
            bbox = line.get("bbox") or (0.0, 0.0, 0.0, 0.0)
            lines.append((round(bbox[1], 1), bbox[0], text.strip()))
    if not lines:
        return page.get_text() or ""
    lines.sort(key=lambda item: (item[0], item[1]))
    return "\n".join(item[2] for item in lines)


def _load_pages(data: bytes, filename: str) -> list[tuple[Image.Image, str]]:
    """Return ``(image, embedded_text)`` for every page of a file.

    A PDF is rasterised page by page (so the caller can store the scan) and its
    embedded text layer — present when the document was produced digitally — is
    returned alongside the image. A scanned PDF has no text layer, so the string
    is empty and the page is transcribed by TrOCR instead. A corrupted or
    password-protected PDF raises :class:`PdfError` so the caller can report it
    precisely; no text is ever fabricated for a file that could not be read.
    """
    if filename.lower().endswith(".pdf") or data[:4] == _PDF_MAGIC:
        import fitz  # PyMuPDF

        try:
            doc = fitz.open(stream=data, filetype="pdf")
        except Exception as exc:  # noqa: BLE001 - surfaced as a typed error
            raise PdfError("PDF_CORRUPTED", f"The PDF could not be opened ({exc}).") from exc
        try:
            if doc.needs_pass:
                raise PdfError(
                    "PDF_PASSWORD_PROTECTED",
                    "The PDF is password-protected and cannot be read.",
                )
            pages: list[tuple[Image.Image, str]] = []
            for page in doc:
                pix = page.get_pixmap(dpi=200)
                image = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
                try:
                    text = _reading_order_text(page)
                except Exception:  # noqa: BLE001 - a missing text layer is fine
                    text = ""
                pages.append((image, text))
            return pages or [(Image.new("RGB", (10, 10), "white"), "")]
        except PdfError:
            raise
        except Exception as exc:  # noqa: BLE001 - a page failed to rasterise
            raise PdfError("PDF_CORRUPTED", f"The PDF could not be rendered ({exc}).") from exc
        finally:
            doc.close()
    return [(Image.open(io.BytesIO(data)).convert("RGB"), "")]


def _detect_lines(img: Image.Image) -> list[tuple[Image.Image, list[tuple[int, int]]]]:
    """Group handwriting into text lines.

    Returns one ``(line_image, word_spans)`` pair per line, where ``word_spans``
    are the ``(x0, x1)`` columns of each word inside the tightly cropped line
    image. Lines are found with a horizontal projection profile: a row belongs
    to a text line when a minimum fraction of its width carries ink. Feeding a
    multi-line blob to TrOCR is what produces nonsense like ``"a b c d"``.

    Long straight rules (notebook lines, table borders) are removed first,
    otherwise they fill the gaps between lines and the profile never separates.
    """
    import cv2

    gray = np.array(img.convert("L"))
    width, height = img.width, img.height
    _, bw = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)

    # Handwriting strokes are far shorter than a sixth of the page, so opening
    # with a long horizontal kernel keeps only the printed rules.
    rules = cv2.morphologyEx(
        bw, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (max(20, width // 6), 3))
    )
    ink = cv2.subtract(bw, rules)

    row_ink = (ink > 0).sum(axis=1)
    active = row_ink > max(2, width * 0.01)

    bands: list[list[int]] = []
    start: int | None = None
    for y in range(height):
        if active[y] and start is None:
            start = y
        elif not active[y] and start is not None:
            bands.append([start, y])
            start = None
    if start is not None:
        bands.append([start, height])

    # Bridge sliver gaps left by stray specks so a single line is not split.
    merged: list[list[int]] = []
    for band in bands:
        if merged and band[0] - merged[-1][1] <= 3:
            merged[-1][1] = band[1]
        else:
            merged.append(band)

    min_height = max(6, height * 0.008)
    detected: list[tuple[Image.Image, list[tuple[int, int]]]] = []
    for y0, y1 in merged:
        if y1 - y0 < min_height:
            continue
        band = ink[y0:y1, :]
        col_ink = (band > 0).sum(axis=0)
        cols = np.where(col_ink > 0)[0]
        if len(cols) == 0:
            continue
        x0, x1 = int(cols[0]), int(cols[-1]) + 1

        # Word boundaries = runs of blank columns wider than a space.
        space = max(4, int((y1 - y0) * 0.6))
        spans: list[tuple[int, int]] = []
        word_start: int | None = None
        blank = 0
        for x in range(x0, x1):
            if col_ink[x] > 0:
                if word_start is None:
                    word_start = x
                blank = 0
            elif word_start is not None:
                blank += 1
                if blank >= space:
                    spans.append((word_start - x0, x - blank + 1 - x0))
                    word_start = None
        if word_start is not None:
            spans.append((word_start - x0, x1 - x0))
        if not spans:
            spans = [(0, x1 - x0)]

        # TrOCR reads a line far more reliably with a little breathing room: a
        # tight crop cuts the ascenders/descenders against the border and turns
        # e.g. "21BCS0001" into "21BC50001". White padding (not a bigger crop,
        # which would pull in the neighbouring line) restores that margin.
        pad = max(4, int((y1 - y0) * 0.25))
        line = ImageOps.expand(img.crop((x0, y0, x1, y1)), border=pad, fill="white")
        detected.append((line, [(s + pad, e + pad) for s, e in spans]))
    return detected


def _split_wide(
    img: Image.Image, spans: list[tuple[int, int]], max_ratio: float = 12.0
) -> list[Image.Image]:
    """Split a long line into word-aligned chunks TrOCR can actually read.

    The TrOCR image processor resizes every input to 384x384, so a very wide,
    short line is distorted beyond recognition. Each chunk is kept within
    ``max_ratio`` times the line height, and cuts are made on word boundaries.
    """
    width, height = img.size
    if height == 0 or not spans:
        return [img]
    max_width = max(1, int(max_ratio * height))
    if width <= max_width:
        return [img]

    chunks: list[Image.Image] = []
    start, end = spans[0]
    for span_start, span_end in spans[1:]:
        if span_end - start > max_width:
            chunks.append(img.crop((start, 0, min(width, end), height)))
            start, end = span_start, span_end
        else:
            end = span_end
    chunks.append(img.crop((start, 0, min(width, end), height)))
    return chunks


def _prepare(img: Image.Image, pad_factor: float = 2.0) -> Image.Image:
    """Normalise a line before handing it to TrOCR.

    TrOCR's image processor force-resizes every input to 384x384. A handwriting
    line is often only ~20 px tall, so it ends up stretched ~17x vertically —
    far outside the model's training distribution — which is what turns words
    into gibberish. Auto-contrast sharpens faint pen/pencil, and adding white
    space above and below halves the vertical stretch (moving the aspect ratio
    closer to the training data), which measurably improves the transcript.
    """
    gray = ImageOps.autocontrast(img.convert("L")).convert("RGB")
    target = max(gray.height + 1, round(gray.height * pad_factor))
    canvas = Image.new("RGB", (gray.width, target), "white")
    canvas.paste(gray, (0, (target - gray.height) // 2))
    return canvas


def _transcribe(processor, model, img: Image.Image) -> tuple[str, float]:
    pixel_values = processor(images=img, return_tensors="pt").pixel_values
    with torch.no_grad():
        generated = model.generate(
            pixel_values,
            output_scores=True,
            return_dict_in_generate=True,
            max_new_tokens=64,
        )
    text = processor.batch_decode(generated.sequences, skip_special_tokens=True)[0].strip()
    token_probs = [torch.softmax(score, dim=-1).max().item() for score in generated.scores]
    confidence = float(np.mean(token_probs)) if token_probs else 0.0
    return text, confidence


def _read_id(chunks: list[Image.Image]) -> str:
    """Re-read ID/roll chunks with the small trunk (see ``settings.ocr_id_model``).

    The chunks are used as-is (the line already carries a white margin from
    ``_detect_lines``): the ``_prepare`` normalisation helps cursive prose but
    distorts alphanumeric codes, turning the very "21BCS0001" we are trying to
    recover back into "21BC50001".
    """
    loaded = ocr_id_processor_model()
    if loaded is None:
        return ""
    processor, model = loaded
    parts: list[str] = []
    for chunk in chunks:
        text, _ = _transcribe(processor, model, chunk)
        if text:
            parts.append(text)
    return " ".join(parts).strip()


def _refine_ids(text: str, chunks: list[Image.Image]) -> str:
    """Replace an ID token the primary model mis-read with the small trunk's.

    Roll numbers are matched exactly downstream, so a single S/5 confusion
    ("21BCS0001" -> "21BC50001") silently breaks student linkage. Only the ID
    token is swapped, leaving the surrounding prose untouched.
    """
    if settings.ocr_id_model == settings.ocr_model:
        return text
    bad = _id_tokens(text)
    if len(bad) != 1:
        return text
    good = _id_tokens(_read_id(chunks))
    if len(good) != 1 or good[0] == bad[0]:
        return text
    return text.replace(bad[0], good[0])


def _trocr_page(
    page_img: Image.Image, processor, model
) -> tuple[list[str], list[float]]:
    """Transcribe every text line of one rasterised page with TrOCR."""
    lines: list[str] = []
    confidences: list[float] = []
    for line_img, spans in _detect_lines(page_img):
        chunks = _split_wide(line_img, spans)
        # A wide line is read as several word-aligned chunks; stitch them back
        # together with spaces so the line reads naturally.
        parts: list[str] = []
        for chunk in chunks:
            text, confidence = _transcribe(processor, model, _prepare(chunk))
            if not text:
                continue
            parts.append(text)
            confidences.append(confidence)
        line_text = _refine_ids(" ".join(parts).strip(), chunks)
        if line_text:
            lines.append(line_text)
    return lines, confidences


def run_ocr(
    data: bytes,
    filename: str = "upload.png",
    page_token: str | None = None,
    page_dir: str | None = None,
) -> OcrResponse:
    pages = _load_pages(data, filename)
    image_dir, safe_token = _resolve_page_dir(page_token, page_dir)

    all_lines: list[str] = []
    line_confidences: list[float] = []
    page_texts: list[str] = []
    page_confidences: list[float] = []
    page_images: list[str] = []

    # TrOCR is heavy to load and each line is expensive to transcribe, so it is
    # loaded lazily and only when a page genuinely lacks an embedded text layer.
    trocr = None
    used_trocr = False

    for index, (page_img, embedded) in enumerate(pages, start=1):
        if _has_text_layer(embedded):
            # Digitally-produced page: the embedded text is exact, so it is used
            # verbatim and the (slow) pixel-level transcription is skipped.
            page_lines = [line.strip() for line in embedded.splitlines() if line.strip()]
            page_conf = [1.0] * len(page_lines)
        else:
            if trocr is None:
                trocr = ocr_processor_model()
            used_trocr = True
            page_lines, page_conf = _trocr_page(page_img, *trocr)

        page_texts.append("\n".join(page_lines))
        all_lines.extend(page_lines)
        line_confidences.extend(page_conf)
        page_confidences.append(round(float(np.mean(page_conf)) if page_conf else 0.0, 4))

        if image_dir is not None and safe_token is not None:
            # Storing the page as a grayscale PNG (scans are effectively
            # bilevel) keeps each page small while remaining readable, which
            # matters because a class-sized upload can hold hundreds of pages.
            # A failure to persist an image must never take OCR down.
            saved = image_dir / f"{safe_token}-{index}.png"
            try:
                page_img.convert("L").save(saved, format="PNG", optimize=True)
                page_images.append(str(saved))
            except OSError:
                pass

    combined = "\n\n".join(t for t in page_texts if t).strip()
    overall = float(np.mean(line_confidences)) if line_confidences else 0.0

    return OcrResponse(
        text=combined,
        confidence=round(overall, 4),
        engine=f"trocr:{settings.ocr_model.split('/')[-1]}" if used_trocr else "pdf-text",
        pages=len(pages),
        lines=all_lines,
        page_texts=page_texts,
        page_confidences=page_confidences,
        page_images=page_images,
    )
