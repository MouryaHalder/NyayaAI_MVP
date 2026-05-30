import re
from pathlib import Path

import fitz
from fastapi import UploadFile


class PDFExtractionError(Exception):
    pass


def validate_pdf_upload(file: UploadFile) -> None:
    filename = (file.filename or "").lower()
    content_type = (file.content_type or "").lower()

    if not filename.endswith(".pdf"):
        raise PDFExtractionError("Please upload a PDF file.")

    if content_type and content_type not in {"application/pdf", "application/x-pdf"}:
        raise PDFExtractionError("The uploaded file does not look like a PDF.")


def _clean_text(text: str) -> str:
    text = text.replace("\x00", " ")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def extract_text_from_pdf(path: Path) -> str:
    try:
        document = fitz.open(path)
    except Exception as exc:
        raise PDFExtractionError("NyayaAI could not open this PDF. Please try another file.") from exc

    pages = []
    try:
        for index, page in enumerate(document, start=1):
            page_text = _clean_text(page.get_text("text"))
            if page_text:
                pages.append(f"Page {index}\n{page_text}")
    finally:
        document.close()

    extracted = _clean_text("\n\n".join(pages))
    if len(extracted) < 40:
        raise PDFExtractionError(
            "This PDF appears to be scanned or image-only. The MVP supports text-based PDFs only."
        )
    return extracted
