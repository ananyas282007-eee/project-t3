from __future__ import annotations

import io
import sys
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock

import pymupdf
from docx import Document as DocxDocument

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app import create_app  # noqa: E402
from database import DocumentStore  # noqa: E402
from extractor import extract_document_insights, split_markdown_by_headers  # noqa: E402
from parser import parse_document  # noqa: E402
from schemas import ActionItem, DocumentInsights, KeyMetric  # noqa: E402


def _sample_insights() -> DocumentInsights:
    return DocumentInsights(
        document_type="financial_report",
        title="Acme Cloud Corp — Q3 2026 Performance Report",
        executive_summary=(
            "Acme Cloud Corp reached $48.6M ARR in Q3 2026 with 34.2% YoY growth. "
            "Gross margin expanded to 78.4% while monthly burn fell to $420,000. "
            "Key priorities include finishing the SOC 2 audit and adding multi-region failover."
        ),
        key_entities=["Acme Cloud Corp", "NovaPay", "Horizon Ventures", "Sarah Chen", "David Park"],
        metrics=[
            KeyMetric(name="ARR", value="$48.6M", unit="USD", source_section="Key Financial Metrics"),
            KeyMetric(name="Gross Margin", value="78.4", unit="%", source_section="Key Financial Metrics"),
        ],
        risks_and_flags=["SOC 2 Type II audit running two weeks behind schedule"],
        action_items=[
            ActionItem(
                task="Finalize SOC 2 Type II evidence package",
                owner="Sarah Chen",
                deadline="2026-10-30",
            )
        ],
        confidence_score=0.95,
    )


def test_parse_markdown_and_txt(tmp_path: Path):
    md_file = tmp_path / "notes.md"
    md_file.write_text("# Title\n\nRevenue grew 25%.", encoding="utf-8")
    text, pages = parse_document(str(md_file))
    assert "# Title" in text
    assert pages == 1

    txt_file = tmp_path / "plain.txt"
    txt_file.write_text("Quarterly summary line.", encoding="utf-8")
    text2, pages2 = parse_document(str(txt_file))
    assert text2 == "Quarterly summary line."
    assert pages2 == 1


def test_parse_docx(tmp_path: Path):
    docx_path = tmp_path / "spec.docx"
    doc = DocxDocument()
    doc.add_heading("Technical Overview", level=1)
    doc.add_paragraph("System latency must remain below 120 ms.")
    table = doc.add_table(rows=2, cols=2)
    table.cell(0, 0).text = "Metric"
    table.cell(0, 1).text = "Target"
    table.cell(1, 0).text = "Uptime"
    table.cell(1, 1).text = "99.95%"
    doc.save(str(docx_path))

    text, pages = parse_document(str(docx_path))
    assert "# Technical Overview" in text
    assert "| Metric | Target |" in text
    assert "99.95%" in text
    assert pages >= 1


def test_parse_digital_pdf(tmp_path: Path):
    pdf_path = tmp_path / "digital.pdf"
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), "Digital PDF Report\nTotal Revenue: $12.5 Million\n" * 4)
    doc.save(str(pdf_path))
    doc.close()

    text, pages = parse_document(str(pdf_path))
    assert "Digital PDF Report" in text
    assert pages == 1


def test_parse_scanned_pdf_triggers_ocr_fallback(tmp_path: Path, monkeypatch):
    pdf_path = tmp_path / "scanned.pdf"
    doc = pymupdf.open()
    doc.new_page()  # Blank/image-only page (< 50 chars)
    doc.save(str(pdf_path))
    doc.close()

    mock_ocr = MagicMock(return_value=([[[[0, 0]], "Scanned Invoice Total: $9,400", 0.99]], 0.1))
    monkeypatch.setattr("parser._get_ocr_engine", lambda: mock_ocr)

    text, pages = parse_document(str(pdf_path))
    assert mock_ocr.called
    assert "Scanned Invoice Total: $9,400" in text
    assert pages == 1


def test_split_markdown_by_headers_chunks_large_docs():
    big_doc = "\n\n".join(
        [f"# Section {i}\n\n" + ("word " * 1500) for i in range(1, 15)]
    )
    chunks = split_markdown_by_headers(big_doc, max_chunk_tokens=5000)
    assert len(chunks) >= 3


def test_extractor_map_reduce_path(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "test-gemini-key")
    sample = _sample_insights()

    fake_client = MagicMock()
    fake_client.models.generate_content.return_value = SimpleNamespace(
        parsed=sample,
        text=sample.model_dump_json(),
    )

    large_doc = "\n\n".join([f"## Part {i}\n\n" + ("data " * 4000) for i in range(1, 6)])
    insights, meta = extract_document_insights(large_doc, filename="large.md", client=fake_client)
    assert meta["mode"] == "map_reduce"
    assert meta["chunk_count"] >= 2
    assert insights.title == sample.title


def test_flask_api_endpoints(monkeypatch):
    sample = _sample_insights()
    monkeypatch.setattr(
        "app.extract_document_insights",
        lambda text, filename: (
            sample,
            {"mode": "single_pass", "chunk_count": 1, "model": "gemini-3.5-flash-lite"},
        ),
    )

    store = DocumentStore(mongo_uri="")
    app = create_app(store=store)
    client = app.test_client()

    health_res = client.get("/api/v1/health")
    assert health_res.status_code == 200
    assert health_res.get_json()["database"] == "in-memory"

    bad_ext = client.post(
        "/api/v1/documents/analyze",
        data={"file": (io.BytesIO(b"hello"), "bad.exe")},
        content_type="multipart/form-data",
    )
    assert bad_ext.status_code == 400

    sample_path = Path(__file__).parent / "sample_report.md"
    with sample_path.open("rb") as fh:
        res = client.post(
            "/api/v1/documents/analyze",
            data={"file": (fh, "sample_report.md")},
            content_type="multipart/form-data",
        )
    assert res.status_code == 201
    created = res.get_json()
    doc_id = created["id"]
    assert created["insights"]["document_type"] == "financial_report"

    list_res = client.get("/api/v1/documents")
    assert list_res.status_code == 200
    assert list_res.get_json()["count"] == 1

    get_res = client.get(f"/api/v1/documents/{doc_id}")
    assert get_res.status_code == 200
    assert get_res.get_json()["id"] == doc_id
