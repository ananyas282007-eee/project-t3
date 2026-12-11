from __future__ import annotations

import logging
import os
import tempfile
import uuid
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS
from google.genai.errors import APIError as GeminiAPIError
from werkzeug.exceptions import RequestEntityTooLarge
from werkzeug.utils import secure_filename

from database import DocumentStore
from extractor import extract_document_insights
from parser import parse_document

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md"}
MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024  # 20 MB

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("t3.api")


def create_app(store: DocumentStore | None = None) -> Flask:
    """Application factory for the Project T3 Flask REST API."""
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = MAX_FILE_SIZE_BYTES
    CORS(app)

    doc_store = store if store is not None else DocumentStore()

    @app.errorhandler(RequestEntityTooLarge)
    def handle_file_too_large(_err):
        return (
            jsonify({"error": "File exceeds the 20 MB maximum upload limit."}),
            413,
        )

    @app.get("/api/v1/health")
    def health():
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        gemini_configured = bool(api_key and api_key != "your_gemini_api_key_here")
        return jsonify(
            {
                "status": "ok",
                "service": "project-t3-backend",
                "database": doc_store.mode,
                "gemini_configured": gemini_configured,
            }
        )

    @app.get("/api/v1/documents")
    def list_documents():
        records = doc_store.list_all()
        return jsonify({"documents": records, "count": len(records)})

    @app.get("/api/v1/documents/<doc_id>")
    def get_document(doc_id: str):
        record = doc_store.get(doc_id)
        if record is None:
            return jsonify({"error": f"Document '{doc_id}' not found."}), 404
        return jsonify(record)

    @app.post("/api/v1/documents/analyze")
    def analyze_document():
        if "file" not in request.files:
            return jsonify({"error": "No 'file' field found in multipart form data."}), 400

        uploaded = request.files["file"]
        raw_filename = uploaded.filename or ""
        safe_name = secure_filename(raw_filename)
        if not safe_name:
            return jsonify({"error": "A valid filename is required."}), 400

        suffix = Path(safe_name).suffix.lower()
        if suffix not in ALLOWED_EXTENSIONS:
            return (
                jsonify(
                    {
                        "error": f"Unsupported file type '{suffix}'. Allowed: PDF, DOCX, TXT, MD."
                    }
                ),
                400,
            )

        file_bytes = uploaded.read()
        file_size = len(file_bytes)
        if file_size == 0:
            return jsonify({"error": "Uploaded file is empty."}), 400
        if file_size > MAX_FILE_SIZE_BYTES:
            return jsonify({"error": "File exceeds the 20 MB maximum upload limit."}), 413

        temp_path: Path | None = None
        try:
            with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
                tmp.write(file_bytes)
                temp_path = Path(tmp.name)

            markdown_text, page_count = parse_document(str(temp_path))
            insights, extraction_meta = extract_document_insights(
                markdown_text,
                filename=safe_name,
            )

            record = {
                "id": str(uuid.uuid4()),
                "filename": safe_name,
                "file_type": suffix.lstrip("."),
                "file_size_bytes": file_size,
                "page_count": page_count,
                "char_count": len(markdown_text),
                "extraction_mode": extraction_meta["mode"],
                "chunk_count": extraction_meta["chunk_count"],
                "model": extraction_meta["model"],
                "created_at": datetime.now(timezone.utc).isoformat(),
                "insights": insights.model_dump(),
            }
            saved = doc_store.save(record)
            return jsonify(saved), 201
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400
        except GeminiAPIError as exc:
            status_code = exc.code if exc.code in {400, 401, 403, 404, 429} else 502
            logger.warning("Gemini API error (%s): %s", exc.code, exc.message)
            return jsonify({"error": f"Gemini API error: {exc.message or str(exc)}"}), status_code
        except RuntimeError as exc:
            logger.exception("Extraction error")
            return jsonify({"error": str(exc)}), 502
        except Exception as exc:
            logger.exception("Unexpected document analysis failure")
            return jsonify({"error": f"Document analysis failed: {exc}"}), 500
        finally:
            if temp_path is not None and temp_path.exists():
                try:
                    temp_path.unlink()
                except OSError:
                    pass

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.getenv("PORT", "5000"))
    app.run(host="0.0.0.0", port=port, debug=False)
