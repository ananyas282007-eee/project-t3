import React, { useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Check,
  CheckSquare,
  Code2,
  Copy,
  Download,
  FileText,
  Gauge,
  LayoutGrid,
  Tags,
} from "lucide-react";
import type { DocumentRecord, DocumentType } from "../types";

interface InsightsViewerProps {
  record: DocumentRecord;
}

const TYPE_STYLES: Record<DocumentType, { label: string; classes: string }> = {
  financial_report: {
    label: "Financial Report",
    classes: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  },
  contract: {
    label: "Contract",
    classes: "bg-indigo-500/15 text-indigo-300 ring-indigo-500/30",
  },
  technical_spec: {
    label: "Technical Spec",
    classes: "bg-sky-500/15 text-sky-300 ring-sky-500/30",
  },
  invoice: {
    label: "Invoice",
    classes: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  },
  research_paper: {
    label: "Research Paper",
    classes: "bg-violet-500/15 text-violet-300 ring-violet-500/30",
  },
  other: {
    label: "Other",
    classes: "bg-slate-500/20 text-slate-300 ring-slate-500/30",
  },
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const InsightsViewer: React.FC<InsightsViewerProps> = ({ record }) => {
  const [activeTab, setActiveTab] = useState<"structured" | "json">("structured");
  const [copied, setCopied] = useState(false);

  const { insights } = record;
  const typeMeta = TYPE_STYLES[insights.document_type] ?? TYPE_STYLES.other;
  const confidencePct = Math.round(Math.min(1, Math.max(0, insights.confidence_score)) * 100);
  const confidenceColor =
    confidencePct >= 80
      ? "bg-emerald-500"
      : confidencePct >= 55
        ? "bg-amber-500"
        : "bg-rose-500";

  const formattedJson = JSON.stringify(insights, null, 2);

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(formattedJson);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([formattedJson], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const baseName = record.filename.replace(/\.[^.]+$/, "");
    link.href = url;
    link.download = `${baseName}-insights.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header Summary Bar */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-lg">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${typeMeta.classes}`}
              >
                {typeMeta.label}
              </span>
              <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">
                {record.page_count} {record.page_count === 1 ? "page" : "pages"}
              </span>
              <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs text-slate-400">
                {record.filename} · {formatBytes(record.file_size_bytes)}
              </span>
              <span className="rounded-full bg-slate-800/80 px-2.5 py-0.5 text-xs text-slate-400">
                {record.extraction_mode === "map_reduce"
                  ? `Map-Reduce (${record.chunk_count} chunks)`
                  : "Single-Pass"}
              </span>
            </div>

            <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
              {insights.title}
            </h2>
          </div>

          {/* Confidence Meter & Tabs */}
          <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center lg:flex-col lg:items-end">
            <div className="min-w-[190px] rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-400">
                  <Gauge className="h-3.5 w-3.5 text-indigo-400" />
                  Confidence
                </span>
                <span className="font-semibold text-slate-100">{confidencePct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${confidenceColor}`}
                  style={{ width: `${confidencePct}%` }}
                />
              </div>
            </div>

            <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1">
              <button
                type="button"
                onClick={() => setActiveTab("structured")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === "structured"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Structured View
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("json")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === "json"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                Raw JSON &amp; Export
              </button>
            </div>
          </div>
        </div>
      </div>

      {activeTab === "structured" ? (
        <div className="space-y-6">
          {/* Executive Summary */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-slate-200">
              <FileText className="h-4 w-4 text-indigo-400" />
              <h3>Executive Summary</h3>
            </div>
            <p className="text-sm leading-relaxed text-slate-300">
              {insights.executive_summary}
            </p>
          </section>

          {/* Key Metrics Grid */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                <BarChart3 className="h-4 w-4 text-emerald-400" />
                <h3>Key Metrics</h3>
              </div>
              <span className="text-xs text-slate-500">
                {insights.metrics.length} extracted
              </span>
            </div>

            {insights.metrics.length === 0 ? (
              <p className="text-xs text-slate-500">No quantitative metrics detected.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {insights.metrics.map((metric, idx) => (
                  <div
                    key={`${metric.name}-${idx}`}
                    className="rounded-xl border border-slate-800/90 bg-slate-950/70 p-4"
                  >
                    <p className="text-xs font-medium text-slate-400">{metric.name}</p>
                    <div className="mt-1.5 flex items-baseline gap-1.5">
                      <span className="text-xl font-bold text-white">{metric.value}</span>
                      {metric.unit && (
                        <span className="text-xs font-medium text-emerald-400">
                          {metric.unit}
                        </span>
                      )}
                    </div>
                    {metric.source_section && (
                      <p className="mt-2 truncate text-[11px] text-slate-500">
                        Source: {metric.source_section}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Action Items & Risks Split */}
          <div className="grid gap-6 xl:grid-cols-5">
            {/* Action Items Table */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 xl:col-span-3">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                  <CheckSquare className="h-4 w-4 text-sky-400" />
                  <h3>Action Items</h3>
                </div>
                <span className="text-xs text-slate-500">
                  {insights.action_items.length} items
                </span>
              </div>

              {insights.action_items.length === 0 ? (
                <p className="text-xs text-slate-500">No action items identified.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        <th className="pb-2.5 pr-3 font-semibold">Task</th>
                        <th className="pb-2.5 pr-3 font-semibold">Owner</th>
                        <th className="pb-2.5 font-semibold">Deadline</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {insights.action_items.map((item, idx) => (
                        <tr key={idx} className="align-top">
                          <td className="py-2.5 pr-3 text-slate-200">{item.task}</td>
                          <td className="py-2.5 pr-3 whitespace-nowrap text-slate-400">
                            {item.owner ?? "—"}
                          </td>
                          <td className="py-2.5 whitespace-nowrap">
                            {item.deadline ? (
                              <span className="inline-flex rounded-md bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-300 ring-1 ring-sky-500/20">
                                {item.deadline}
                              </span>
                            ) : (
                              <span className="text-slate-500">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Risks & Flags Alert List */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 xl:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                  <h3>Risks &amp; Flags</h3>
                </div>
                <span className="text-xs text-slate-500">
                  {insights.risks_and_flags.length} flagged
                </span>
              </div>

              {insights.risks_and_flags.length === 0 ? (
                <p className="text-xs text-slate-500">No risks or anomalies flagged.</p>
              ) : (
                <ul className="space-y-2.5">
                  {insights.risks_and_flags.map((risk, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100"
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <span>{risk}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Key Entities Tag Cloud */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                <Tags className="h-4 w-4 text-violet-400" />
                <h3>Key Entities</h3>
              </div>
              <span className="text-xs text-slate-500">
                {insights.key_entities.length} entities
              </span>
            </div>

            {insights.key_entities.length === 0 ? (
              <p className="text-xs text-slate-500">No named entities extracted.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {insights.key_entities.map((entity, idx) => (
                  <span
                    key={`${entity}-${idx}`}
                    className="inline-flex items-center rounded-full border border-slate-700 bg-slate-950/80 px-3 py-1 text-xs font-medium text-slate-200"
                  >
                    {entity}
                  </span>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Raw JSON & Export Tab */
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-200">
                Validated DocumentInsights JSON
              </h3>
              <p className="text-xs text-slate-400">
                Pydantic-validated structured output ready for downstream workflows.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyJson}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy JSON
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                <Download className="h-3.5 w-3.5" />
                Download .json
              </button>
            </div>
          </div>

          <pre className="max-h-[540px] overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs leading-relaxed text-emerald-300">
            <code>{formattedJson}</code>
          </pre>
        </section>
      )}
    </div>
  );
};
