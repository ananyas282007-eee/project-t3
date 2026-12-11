# Project T3 — AI Document Intelligence Pipeline

Full-stack AI Document Intelligence Pipeline that ingests PDF, DOCX, TXT, and Markdown files, extracts layout-aware text (with automatic RapidOCR fallback for scanned PDFs), synthesizes Pydantic v2-validated **DocumentInsights** via Google Gemini, persists results in MongoDB (with automatic in-memory fallback), and renders them in a React + TypeScript + Tailwind CSS dashboard.

## Architecture

- **`backend/`**: Python 3.12 + Flask REST API, PyMuPDF (`pymupdf4llm` + `pymupdf`), `rapidocr-onnxruntime`, `python-docx`, `google-genai`, `pydantic>=2.0`, and `pymongo`.
  - `schemas.py`: `KeyMetric`, `ActionItem`, and `DocumentInsights` Pydantic v2 output contract.
  - `parser.py`: Layout-aware PDF/DOCX/TXT/MD parsing with `< 50` chars/page PNG rendering + RapidOCR fallback.
  - `extractor.py`: Structured Gemini extraction with strict grounding and `#` / `##` Markdown header Map-Reduce chunking above 15,000 tokens.
  - `database.py` & `app.py`: MongoDB persistence with graceful in-memory fallback and REST API (`/api/v1/health`, `/api/v1/documents/analyze`, `/api/v1/documents`, `/api/v1/documents/<doc_id>`).
- **`frontend/`**: Vite + React + TypeScript + Tailwind CSS v4 + Lucide icons dashboard with staged upload progress, structured insights viewer, raw JSON copy/download, and history sidebar.

## Local Development

### 1. Backend
```bash
cd backend
uv venv .venv --python 3.12
uv pip install --python .venv/Scripts/python.exe -r requirements.txt
cp .env.example .env  # Add GEMINI_API_KEY (and optional MONGO_URI)
.venv/Scripts/python.exe app.py
```

### 2. Frontend
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

### 3. Tests
```bash
backend/.venv/Scripts/pytest.exe backend/tests/test_pipeline.py -v
```

## Deployment (Vercel Services)

Root `vercel.json` configures **Vercel Services** (Beta) to serve `frontend/` (Vite SPA) and `backend/` (Flask API under `/api/*`) together on one domain. Set `GEMINI_API_KEY` (and optional `GEMINI_MODEL`, `MONGO_URI`) in Vercel project environment variables.
