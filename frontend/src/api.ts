import type { DocumentRecord, HealthStatus, UploadStage } from "./types";

const API_BASE = (
  import.meta.env.VITE_API_URL ??
  (import.meta.env.PROD ? "" : "http://localhost:5000")
).replace(/\/+$/, "");

export async function fetchHealth(): Promise<HealthStatus> {
  const res = await fetch(`${API_BASE}/api/v1/health`);
  if (!res.ok) {
    throw new Error(`Health check failed (${res.status})`);
  }
  return res.json();
}

export async function listDocuments(): Promise<DocumentRecord[]> {
  const res = await fetch(`${API_BASE}/api/v1/documents`);
  if (!res.ok) {
    throw new Error(`Failed to fetch document history (${res.status})`);
  }
  const data = await res.json();
  return data.documents ?? [];
}

export async function getDocument(docId: string): Promise<DocumentRecord> {
  const res = await fetch(`${API_BASE}/api/v1/documents/${encodeURIComponent(docId)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Failed to load document (${res.status})`);
  }
  return res.json();
}

export function analyzeDocument(
  file: File,
  onStageChange: (stage: UploadStage) => void
): Promise<DocumentRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let parseTimer: number | undefined;

    const cleanup = () => {
      if (parseTimer !== undefined) {
        window.clearTimeout(parseTimer);
      }
    };

    onStageChange("uploading");

    xhr.upload.addEventListener("load", () => {
      onStageChange("parsing");
      parseTimer = window.setTimeout(() => {
        onStageChange("extracting");
      }, 900);
    });

    xhr.addEventListener("load", () => {
      cleanup();
      let payload: Record<string, unknown> = {};
      try {
        payload = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Non-JSON response handled below
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(payload as unknown as DocumentRecord);
      } else {
        const message =
          typeof payload.error === "string"
            ? payload.error
            : `Analysis failed with HTTP ${xhr.status}`;
        reject(new Error(message));
      }
    });

    xhr.addEventListener("error", () => {
      cleanup();
      reject(new Error("Network error: Unable to reach the backend API."));
    });

    xhr.addEventListener("abort", () => {
      cleanup();
      reject(new Error("Upload was cancelled."));
    });

    const formData = new FormData();
    formData.append("file", file);

    xhr.open("POST", `${API_BASE}/api/v1/documents/analyze`);
    xhr.send(formData);
  });
}
