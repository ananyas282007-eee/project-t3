import React from "react";
import { Clock, Database, FileText, Plus, Sparkles } from "lucide-react";
import type { DocumentRecord, HealthStatus } from "../types";

interface HistorySidebarProps {
  documents: DocumentRecord[];
  selectedId: string | null;
  health: HealthStatus | null;
  onSelect: (docId: string) => void;
  onNewAnalysis: () => void;
}

function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export const HistorySidebar: React.FC<HistorySidebarProps> = ({
  documents,
  selectedId,
  health,
  onSelect,
  onNewAnalysis,
}) => {
  return (
    <aside className="flex w-full flex-col border-b border-slate-800 bg-slate-950/90 lg:w-80 lg:shrink-0 lg:border-r lg:border-b-0">
      {/* Brand & New Button */}
      <div className="border-b border-slate-800 p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-500/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-white">Project T3</h1>
              <p className="text-[11px] text-slate-400">Document Intelligence</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onNewAnalysis}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            New
          </button>
        </div>

        {/* Service Status Pill */}
        <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-800/90 bg-slate-900/60 px-3 py-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span
              className={`h-2 w-2 rounded-full ${
                health?.status === "ok" ? "bg-emerald-400" : "bg-rose-400"
              }`}
            />
            {health?.status === "ok" ? "API Online" : "API Offline"}
          </span>
          <span className="inline-flex items-center gap-1 text-slate-400">
            <Database className="h-3 w-3 text-indigo-400" />
            {health?.database === "mongodb" ? "MongoDB" : "In-Memory"}
          </span>
        </div>
      </div>

      {/* Document History List */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="mb-3 flex items-center justify-between px-1">
          <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
            Analysis History
          </span>
          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
            {documents.length}
          </span>
        </div>

        {documents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-500">
            No documents analyzed yet. Upload a file to begin.
          </div>
        ) : (
          <ul className="space-y-2">
            {documents.map((doc) => {
              const active = doc.id === selectedId;
              return (
                <li key={doc.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(doc.id)}
                    className={`w-full rounded-xl border p-3 text-left transition-all ${
                      active
                        ? "border-indigo-500/60 bg-indigo-500/15 shadow-sm"
                        : "border-slate-800/80 bg-slate-900/40 hover:border-slate-700 hover:bg-slate-900/80"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <FileText
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          active ? "text-indigo-400" : "text-slate-500"
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-slate-100">
                          {doc.insights.title || doc.filename}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-400">
                          {doc.filename}
                        </p>
                        <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500">
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-medium text-slate-300">
                            {doc.insights.document_type}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-2.5 w-2.5" />
                            {formatTimestamp(doc.created_at)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
};
