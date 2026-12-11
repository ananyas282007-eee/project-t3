export type DocumentType =
  | "contract"
  | "financial_report"
  | "technical_spec"
  | "invoice"
  | "research_paper"
  | "other";

export interface KeyMetric {
  name: string;
  value: string;
  unit: string | null;
  source_section: string | null;
}

export interface ActionItem {
  task: string;
  owner: string | null;
  deadline: string | null;
}

export interface DocumentInsights {
  document_type: DocumentType;
  title: string;
  executive_summary: string;
  key_entities: string[];
  metrics: KeyMetric[];
  risks_and_flags: string[];
  action_items: ActionItem[];
  confidence_score: number;
}

export interface DocumentRecord {
  id: string;
  filename: string;
  file_type: string;
  file_size_bytes: number;
  page_count: number;
  char_count: number;
  extraction_mode: string;
  chunk_count: number;
  model?: string;
  created_at: string;
  insights: DocumentInsights;
}

export interface HealthStatus {
  status: string;
  service: string;
  database: "mongodb" | "in-memory" | string;
  gemini_configured: boolean;
}

export type UploadStage = "idle" | "uploading" | "parsing" | "extracting";
