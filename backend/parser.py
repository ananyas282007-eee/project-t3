from __future__ import annotations

import math
from pathlib import Path

import pymupdf as fitz
import pymupdf4llm
from docx import Document as DocxDocument
from docx.oxml.table import CT_Tbl
from docx.oxml.text.paragraph import CT_P
from docx.table import Table
from docx.text.paragraph import Paragraph

MIN_CHARS_PER_PAGE_FOR_DIGITAL_PDF = 50
OCR_RENDER_DPI = 200

_ocr_engine = None


def _get_ocr_engine():
    """Lazily initialize RapidOCR to avoid startup overhead on digital/text files."""
    global _ocr_engine
    if _ocr_engine is None:
        from rapidocr_onnxruntime import RapidOCR

        _ocr_engine = RapidOCR()
    return _ocr_engine


def _ocr_pdf_pages(doc: fitz.Document) -> str:
    """Render each PDF page to PNG and extract text via RapidOCR."""
    ocr = _get_ocr_engine()
    pages_markdown: list[str] = []

    for index, page in enumerate(doc):
        pixmap = page.get_pixmap(dpi=OCR_RENDER_DPI)
        png_bytes = pixmap.tobytes("png")
        result, _ = ocr(png_bytes)
        if result:
            lines = [entry[1].strip() for entry in result if len(entry) >= 2 and entry[1]]
            page_text = "\n".join(lines)
        else:
            page_text = ""
        pages_markdown.append(f"## Page {index + 1}\n\n{page_text}".strip())

    return "\n\n".join(pages_markdown).strip()


def _parse_pdf(path: Path) -> tuple[str, int]:
    """Parse PDF with pymupdf4llm and fall back to RapidOCR on scanned pages."""
    with fitz.open(str(path)) as doc:
        page_count = max(len(doc), 1)
        markdown_text = pymupdf4llm.to_markdown(str(path)).strip()

        avg_chars_per_page = len(markdown_text) / page_count
        if avg_chars_per_page < MIN_CHARS_PER_PAGE_FOR_DIGITAL_PDF:
            ocr_text = _ocr_pdf_pages(doc)
            if len(ocr_text) > len(markdown_text):
                markdown_text = ocr_text

    return markdown_text, page_count


def _format_docx_table(table: Table) -> str:
    """Convert a python-docx Table into a Markdown table."""
    rows: list[list[str]] = []
    for row in table.rows:
        cells = [cell.text.replace("\n", " ").strip() for cell in row.cells]
        rows.append(cells)

    if not rows:
        return ""

    col_count = max(len(r) for r in rows)
    normalized = [r + [""] * (col_count - len(r)) for r in rows]

    header = "| " + " | ".join(normalized[0]) + " |"
    separator = "| " + " | ".join(["---"] * col_count) + " |"
    body = ["| " + " | ".join(row) + " |" for row in normalized[1:]]
    return "\n".join([header, separator, *body])


def _parse_docx(path: Path) -> tuple[str, int]:
    """Extract headings, paragraphs, and tables from a DOCX file as Markdown."""
    doc = DocxDocument(str(path))
    blocks: list[str] = []

    for child in doc.element.body.iterchildren():
        if isinstance(child, CT_P):
            paragraph = Paragraph(child, doc)
            text = paragraph.text.strip()
            if not text:
                continue
            style_name = (paragraph.style.name or "").lower() if paragraph.style else ""
            if style_name.startswith("heading"):
                level_str = style_name.replace("heading", "").strip()
                level = int(level_str) if level_str.isdigit() else 1
                level = min(max(level, 1), 6)
                blocks.append(f"{'#' * level} {text}")
            elif style_name == "title":
                blocks.append(f"# {text}")
            else:
                blocks.append(text)
        elif isinstance(child, CT_Tbl):
            table = Table(child, doc)
            table_md = _format_docx_table(table)
            if table_md:
                blocks.append(table_md)

    markdown_text = "\n\n".join(blocks).strip()
    estimated_pages = max(1, math.ceil(len(markdown_text) / 3000)) if markdown_text else 1
    return markdown_text, estimated_pages


def _parse_plain_text(path: Path) -> tuple[str, int]:
    """Read UTF-8 (with fallback encodings) plain text or Markdown files."""
    raw = path.read_bytes()
    for encoding in ("utf-8", "utf-8-sig", "cp1252", "latin-1"):
        try:
            text = raw.decode(encoding).strip()
            return text, 1
        except UnicodeDecodeError:
            continue
    return raw.decode("utf-8", errors="replace").strip(), 1


def parse_document(file_path: str) -> tuple[str, int]:
    """Parse PDF, DOCX, TXT, or MD into (markdown_text, page_count)."""
    path = Path(file_path)
    if not path.exists() or not path.is_file():
        raise FileNotFoundError(f"Document not found: {file_path}")

    suffix = path.suffix.lower()
    if suffix == ".pdf":
        text, page_count = _parse_pdf(path)
    elif suffix == ".docx":
        text, page_count = _parse_docx(path)
    elif suffix in {".txt", ".md"}:
        text, page_count = _parse_plain_text(path)
    else:
        raise ValueError(
            f"Unsupported file extension '{suffix}'. Supported: .pdf, .docx, .txt, .md"
        )

    if not text.strip():
        raise ValueError("No readable text could be extracted from the uploaded document.")

    return text, page_count
