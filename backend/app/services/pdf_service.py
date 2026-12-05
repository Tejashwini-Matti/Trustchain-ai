"""Text-based PDF extraction helper for Indian salary slips and loan documents.

Prefers PyMuPDF when its native binary can load, and falls back to pure-Python
`pypdf` when OS Application Control blocks native extensions. Supports
text-based PDFs only; image-only/scanned PDFs return a clear error noting OCR
is not enabled. Never marks a locally parsed PDF as externally verified.
"""

import io
import re
from typing import Optional, Tuple

from app.schemas import PdfExtractionResponse


INCOME_PATTERNS = [
    re.compile(
        r"(?:net\s+pay|net\s+salary|take[\s\-]+home|monthly\s+income|monthly\s+salary|gross\s+pay|total\s+earnings)\s*[:\-]?\s*(?:₹|rs\.?|inr|\$)?\s*([\d,]+(?:\.\d{1,2})?)",
        re.IGNORECASE,
    ),
    re.compile(
        r"(?:₹|rs\.?|inr|\$)\s*([\d,]+(?:\.\d{1,2})?)\s*(?:/mo|/month|per\s+month|monthly|p\.m\.)",
        re.IGNORECASE,
    ),
]
EMI_PATTERNS = [
    re.compile(
        r"(?:existing\s+emi|monthly\s+emi|monthly\s+instal(?:l)?ment|monthly\s+loan\s+payment|loan\s+emi)\s*[:\-]?\s*(?:₹|rs\.?|inr|\$)?\s*([\d,]+(?:\.\d{1,2})?)",
        re.IGNORECASE,
    ),
]
CREDIT_PATTERNS = [
    re.compile(r"(?:credit\s+score|cibil\s+score|bureau\s+score|score)\s*[:\-]?\s*(\d{3})", re.IGNORECASE),
]


def _parse_amount(raw: str) -> Optional[float]:
    try:
        return float(raw.replace(",", ""))
    except ValueError:
        return None


def _read_pdf_text(filename: str, content: bytes) -> Tuple[int, str, str]:
    """Return (page_count, full_text, engine_name)."""
    try:
        import fitz  # type: ignore

        doc = fitz.open(stream=content, filetype="pdf")
        try:
            page_count = doc.page_count
            pages_text = [page.get_text("text") for page in doc]
        finally:
            doc.close()
        return page_count, "\n".join(pages_text).strip(), "PyMuPDF"
    except (ImportError, OSError):
        pass
    except Exception as exc:
        raise ValueError(f"Could not parse '{filename}' as a valid PDF document.") from exc

    try:
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(content))
        page_count = len(reader.pages)
        pages_text = [(page.extract_text() or "") for page in reader.pages]
        return page_count, "\n".join(pages_text).strip(), "pypdf"
    except Exception as exc:
        raise ValueError(f"Could not parse '{filename}' as a valid PDF document.") from exc


def extract_pdf_evidence(filename: str, content: bytes) -> PdfExtractionResponse:
    """Extract readable text and numeric cues from a text-based PDF."""
    if not content:
        raise ValueError("Uploaded PDF file is empty.")

    page_count, full_text, engine = _read_pdf_text(filename, content)
    if not full_text:
        raise ValueError(
            f"'{filename}' contains no extractable text (likely a scanned or image-only PDF). "
            "OCR is not enabled in this prototype; please enter supporting income manually."
        )

    detected_income: Optional[float] = None
    for pat in INCOME_PATTERNS:
        match = pat.search(full_text)
        if match:
            detected_income = _parse_amount(match.group(1))
            if detected_income is not None:
                break

    detected_emi: Optional[float] = None
    for pat in EMI_PATTERNS:
        match = pat.search(full_text)
        if match:
            detected_emi = _parse_amount(match.group(1))
            if detected_emi is not None:
                break

    detected_credit: Optional[int] = None
    for pat in CREDIT_PATTERNS:
        match = pat.search(full_text)
        if match:
            val = int(match.group(1))
            if 300 <= val <= 900:
                detected_credit = val
                break

    preview = full_text[:450].replace("\r\n", "\n")
    return PdfExtractionResponse(
        filename=filename,
        page_count=page_count,
        extracted_char_count=len(full_text),
        detected_monthly_income=detected_income,
        detected_emi=detected_emi,
        detected_credit_score=detected_credit,
        text_preview=preview,
        note=(
            f"Read locally from text-based PDF using {engine} (no OCR, not externally verified)."
        ),
    )
