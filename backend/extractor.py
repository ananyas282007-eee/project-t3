from __future__ import annotations

import json
import os
import re
from typing import Any

import tiktoken
from google import genai
from google.genai import types

from schemas import DocumentInsights

MAX_SINGLE_PASS_TOKENS = 15_000
CHUNK_TARGET_TOKENS = 12_000
DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"

SYSTEM_PROMPT = """You are a senior document intelligence analyst.
Extract structured insights from the provided document strictly following the DocumentInsights schema.

Rules:
1. Ground every single fact, metric, entity, risk, and action item strictly in the provided text.
2. Never fabricate, extrapolate, or guess missing data. Use null for missing optional scalar fields (unit, source_section, owner, deadline) and [] for empty lists.
3. Write `executive_summary` as a concise, information-dense 3-sentence synthesis of the document.
4. Set `confidence_score` between 0.0 and 1.0 based on text clarity, completeness, and ambiguity."""

REDUCE_SYSTEM_PROMPT = """You are consolidating partial DocumentInsights JSON extractions from consecutive sections of one document into a single unified DocumentInsights object.

Rules:
1. Preserve all grounded facts, metrics, risks, and action items without inventing new details.
2. Deduplicate overlapping entities, metrics, risks, and action items.
3. Produce a unified `title`, `document_type`, and a concise 3-sentence `executive_summary` covering the full document.
4. Compute an overall `confidence_score` between 0.0 and 1.0 reflecting the combined extractions."""


def estimate_tokens(text: str, model: str = "gpt-4o-mini") -> int:
    """Estimate token count using tiktoken with a deterministic fallback."""
    try:
        try:
            encoding = tiktoken.encoding_for_model(model)
        except KeyError:
            encoding = tiktoken.get_encoding("cl100k_base")
        return len(encoding.encode(text))
    except Exception:
        return max(1, len(text) // 4)


def split_markdown_by_headers(
    markdown_text: str,
    max_chunk_tokens: int = CHUNK_TARGET_TOKENS,
    model: str = "gpt-4o-mini",
) -> list[str]:
    """Split Markdown by top-level (# / ##) headers into token-bounded chunks."""
    header_pattern = re.compile(r"(?m)^(?=#{1,2}\s)")
    raw_sections = [s.strip() for s in header_pattern.split(markdown_text) if s.strip()]
    if not raw_sections:
        raw_sections = [markdown_text.strip()]

    # Further split any single oversized section along paragraph boundaries.
    normalized_sections: list[str] = []
    for section in raw_sections:
        if estimate_tokens(section, model) <= max_chunk_tokens:
            normalized_sections.append(section)
            continue

        paragraphs = [p.strip() for p in section.split("\n\n") if p.strip()]
        current_parts: list[str] = []
        for para in paragraphs:
            candidate = "\n\n".join([*current_parts, para])
            if current_parts and estimate_tokens(candidate, model) > max_chunk_tokens:
                normalized_sections.append("\n\n".join(current_parts))
                current_parts = [para]
            else:
                current_parts.append(para)
        if current_parts:
            normalized_sections.append("\n\n".join(current_parts))

    # Pack adjacent sections cleanly up to max_chunk_tokens.
    chunks: list[str] = []
    buffer: list[str] = []
    for section in normalized_sections:
        candidate = "\n\n".join([*buffer, section])
        if buffer and estimate_tokens(candidate, model) > max_chunk_tokens:
            chunks.append("\n\n".join(buffer))
            buffer = [section]
        else:
            buffer.append(section)

    if buffer:
        chunks.append("\n\n".join(buffer))

    return chunks


def _parse_with_gemini(
    client: genai.Client,
    model: str,
    system_prompt: str,
    user_content: str,
) -> DocumentInsights:
    """Invoke Gemini structured output generation for DocumentInsights."""
    response = client.models.generate_content(
        model=model,
        contents=user_content,
        config=types.GenerateContentConfig(
            system_instruction=system_prompt,
            temperature=0.0,
            response_mime_type="application/json",
            response_schema=DocumentInsights,
        ),
    )

    parsed = getattr(response, "parsed", None)
    if isinstance(parsed, DocumentInsights):
        return parsed
    if isinstance(parsed, dict):
        return DocumentInsights.model_validate(parsed)

    text = getattr(response, "text", None)
    if text:
        return DocumentInsights.model_validate_json(text)

    raise RuntimeError("Gemini model returned an empty structured response.")


def extract_document_insights(
    markdown_text: str,
    *,
    filename: str = "document",
    client: genai.Client | None = None,
) -> tuple[DocumentInsights, dict[str, Any]]:
    """Extract validated DocumentInsights using single-pass or map-reduce chunking."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if client is None:
        if not api_key or api_key == "your_gemini_api_key_here":
            raise RuntimeError(
                "GEMINI_API_KEY is not configured. Copy backend/.env.example to backend/.env and set GEMINI_API_KEY."
            )
        client = genai.Client(api_key=api_key)

    model = os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL).strip() or DEFAULT_GEMINI_MODEL
    token_count = estimate_tokens(markdown_text)

    if token_count <= MAX_SINGLE_PASS_TOKENS:
        insights = _parse_with_gemini(
            client=client,
            model=model,
            system_prompt=SYSTEM_PROMPT,
            user_content=f"Filename: {filename}\n\nDocument Content:\n{markdown_text}",
        )
        return insights, {
            "mode": "single_pass",
            "chunk_count": 1,
            "estimated_tokens": token_count,
            "model": model,
        }

    # Map phase: extract insights per header-delimited chunk.
    chunks = split_markdown_by_headers(markdown_text, CHUNK_TARGET_TOKENS)
    partials: list[dict[str, Any]] = []
    for idx, chunk in enumerate(chunks, start=1):
        partial = _parse_with_gemini(
            client=client,
            model=model,
            system_prompt=SYSTEM_PROMPT,
            user_content=(
                f"Filename: {filename} (Section Chunk {idx} of {len(chunks)})\n\n"
                f"Document Content:\n{chunk}"
            ),
        )
        partials.append(partial.model_dump())

    # Reduce phase: synthesize unified DocumentInsights from chunk results.
    reduce_payload = json.dumps(partials, indent=2)
    reduced = _parse_with_gemini(
        client=client,
        model=model,
        system_prompt=REDUCE_SYSTEM_PROMPT,
        user_content=(
            f"Filename: {filename}\nTotal Chunks: {len(chunks)}\n\n"
            f"Section Extractions:\n{reduce_payload}"
        ),
    )
    return reduced, {
        "mode": "map_reduce",
        "chunk_count": len(chunks),
        "estimated_tokens": token_count,
        "model": model,
    }
