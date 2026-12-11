from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field


class KeyMetric(BaseModel):
    """Quantitative metric extracted from a document."""

    name: str = Field(..., description="Descriptive name of the metric.")
    value: str = Field(..., description="Exact value as stated in the document.")
    unit: Optional[str] = Field(
        default=None,
        description="Unit of measurement (e.g., USD, %, ms) or null if none.",
    )
    source_section: Optional[str] = Field(
        default=None,
        description="Section heading or location where this metric appears.",
    )


class ActionItem(BaseModel):
    """Actionable task, obligation, or milestone identified in a document."""

    task: str = Field(..., description="Clear description of the required action.")
    owner: Optional[str] = Field(
        default=None,
        description="Person, team, or organization responsible, or null if unspecified.",
    )
    deadline: Optional[str] = Field(
        default=None,
        description="Due date or timeframe stated in the document, or null if unspecified.",
    )


DocumentType = Literal[
    "contract",
    "financial_report",
    "technical_spec",
    "invoice",
    "research_paper",
    "other",
]


class DocumentInsights(BaseModel):
    """Validated structured intelligence synthesized from an uploaded document."""

    document_type: DocumentType = Field(
        ...,
        description="Best-matching classification for the document.",
    )
    title: str = Field(
        ...,
        description="Document title or concise descriptive title derived from the content.",
    )
    executive_summary: str = Field(
        ...,
        description="Concise 3-sentence synthesis grounded strictly in the document.",
    )
    key_entities: list[str] = Field(
        default_factory=list,
        description="Organizations, people, products, or systems explicitly named.",
    )
    metrics: list[KeyMetric] = Field(
        default_factory=list,
        description="Key quantitative metrics or financial/technical figures.",
    )
    risks_and_flags: list[str] = Field(
        default_factory=list,
        description="Identified risks, compliance concerns, anomalies, or warnings.",
    )
    action_items: list[ActionItem] = Field(
        default_factory=list,
        description="Concrete next steps, deliverables, or obligations.",
    )
    confidence_score: float = Field(
        ...,
        ge=0.0,
        le=1.0,
        description="Confidence score between 0.0 and 1.0 reflecting extraction completeness.",
    )
