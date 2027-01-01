"""Extract plain text from uploaded PDF, DOCX, TXT, or Markdown resumes."""

from __future__ import annotations

import io
import re
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

from pypdf import PdfReader

SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md", ".markdown"}
MAX_TEXT_CHARS = 50_000


def _normalize_text(raw: str) -> str:
    text = raw.replace("\r\n", "\n").replace("\r", "\n")
    text = text.replace("\u00a0", " ").replace("\ufeff", "")
    # Collapse excessive horizontal whitespace while preserving line breaks
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.split("\n")]
    # Collapse 3+ blank lines down to 2
    cleaned: list[str] = []
    blank_run = 0
    for line in lines:
        if not line:
            blank_run += 1
            if blank_run <= 1:
                cleaned.append("")
        else:
            blank_run = 0
            cleaned.append(line)
    return "\n".join(cleaned).strip()[:MAX_TEXT_CHARS]


def _extract_pdf(content: bytes) -> str:
    reader = PdfReader(io.BytesIO(content))
    pages: list[str] = []
    for page in reader.pages:
        extracted = page.extract_text() or ""
        if extracted.strip():
            pages.append(extracted)
    return _normalize_text("\n\n".join(pages))


def _extract_docx(content: bytes) -> str:
    ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
    with zipfile.ZipFile(io.BytesIO(content)) as zf:
        if "word/document.xml" not in zf.namelist():
            raise ValueError("Invalid DOCX file: missing word/document.xml.")
        xml_bytes = zf.read("word/document.xml")

    root = ET.fromstring(xml_bytes)
    paragraphs: list[str] = []
    for para in root.findall(".//w:p", ns):
        parts: list[str] = []
        for elem in para.iter():
            tag = elem.tag.rsplit("}", 1)[-1]
            if tag == "t" and elem.text:
                parts.append(elem.text)
            elif tag == "tab":
                parts.append(" ")
            elif tag == "br":
                parts.append("\n")
        line = "".join(parts).strip()
        if line:
            paragraphs.append(line)
    return _normalize_text("\n".join(paragraphs))


def extract_text_from_bytes(filename: str, content: bytes) -> str:
    """Return normalized plain text from PDF, DOCX, TXT, or Markdown bytes."""
    ext = Path(filename or "resume.txt").suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise ValueError(
            f"Unsupported file type '{ext or 'unknown'}'. Upload a PDF, DOCX, TXT, or MD file."
        )
    if not content:
        raise ValueError("Uploaded file is empty.")

    if ext == ".pdf":
        text = _extract_pdf(content)
    elif ext == ".docx":
        text = _extract_docx(content)
    else:
        try:
            text = _normalize_text(content.decode("utf-8"))
        except UnicodeDecodeError:
            text = _normalize_text(content.decode("latin-1", errors="replace"))

    if len(text) < 20:
        raise ValueError(
            "Could not extract enough readable text from this file. If it is a scanned image PDF, please paste your CV text directly."
        )
    return text
