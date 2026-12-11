import React, { useCallback, useEffect, useState } from "react";
import { FileSearch } from "lucide-react";
import { analyzeDocument, fetchHealth, getDocument, listDocuments } from "./api";
import { HistorySidebar } from "./components/HistorySidebar";
import { InsightsViewer } from "./components/InsightsViewer";
import { UploadZone } from "./components/UploadZone";
import type { DocumentRecord, HealthStatus, UploadStage } from "./types";

export const App: React.FC = () => {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<DocumentRecord | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [stage, setStage] = useState<UploadStage>("idle");
  const [error, setError] = useState<string | null>(null);

  const refreshHistory = useCallback(async () => {
    try {
      const [healthData, docs] = await Promise.all([fetchHealth(), listDocuments()]);
      setHealth(healthData);
      setDocuments(docs);
    } catch {
      setHealth(null);
    }
  }, []);

  useEffect(() => {
    refreshHistory();
  }, [refreshHistory]);

  const handleFileSelected = async (file: File) => {
    setError(null);
    try {
      const created = await analyzeDocument(file, setStage);
      setSelectedDoc(created);
      setDocuments((prev) => [created, ...prev.filter((d) => d.id !== created.id)]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze document.");
    } finally {
      setStage("idle");
    }
  };

  const handleSelectHistory = async (docId: string) => {
    setError(null);
    const localMatch = documents.find((d) => d.id === docId);
    if (localMatch) {
      setSelectedDoc(localMatch);
    }
    try {
      const fresh = await getDocument(docId);
      setSelectedDoc(fresh);
    } catch (err) {
      if (!localMatch) {
        setError(err instanceof Error ? err.message : "Failed to load selected document.");
      }
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100 lg:flex-row">
      <HistorySidebar
        documents={documents}
        selectedId={selectedDoc?.id ?? null}
        health={health}
        onSelect={handleSelectHistory}
        onNewAnalysis={() => {
          setSelectedDoc(null);
          setError(null);
        }}
      />

      <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 lg:py-8">
        <div className="mx-auto max-w-5xl space-y-6">
          <UploadZone
            stage={stage}
            error={error}
            onDismissError={() => setError(null)}
            onFileSelected={handleFileSelected}
          />

          {selectedDoc ? (
            <InsightsViewer record={selectedDoc} />
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-800/80 bg-slate-900/30 px-6 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-slate-500 ring-1 ring-slate-800">
                <FileSearch className="h-7 w-7" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-200">
                Ready for Document Intelligence
              </h2>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
                Upload a PDF, DOCX, TXT, or Markdown file above to extract layout-aware text,
                synthesize Pydantic-validated insights, and inspect metrics, risks, and action
                items.
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default App;
