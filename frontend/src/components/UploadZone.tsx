import React, { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  Loader2,
  ScanText,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import type { UploadStage } from "../types";

interface UploadZoneProps {
  stage: UploadStage;
  error: string | null;
  onDismissError: () => void;
  onFileSelected: (file: File) => void;
}

const ACCEPTED_EXTENSIONS = [".pdf", ".docx", ".txt", ".md"];
const MAX_SIZE_BYTES = 20 * 1024 * 1024;

const PIPELINE_STEPS: { key: Exclude<UploadStage, "idle">; label: string; icon: React.ReactNode }[] = [
  {
    key: "uploading",
    label: "Uploading...",
    icon: <UploadCloud className="h-4 w-4" />,
  },
  {
    key: "parsing",
    label: "Parsing Layout & OCR...",
    icon: <ScanText className="h-4 w-4" />,
  },
  {
    key: "extracting",
    label: "Extracting Structured Insights...",
    icon: <Sparkles className="h-4 w-4" />,
  },
];

export const UploadZone: React.FC<UploadZoneProps> = ({
  stage,
  error,
  onDismissError,
  onFileSelected,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const isProcessing = stage !== "idle";

  const validateAndEmit = (file: File | undefined) => {
    if (!file || isProcessing) return;
    setLocalError(null);
    onDismissError();

    const lower = file.name.toLowerCase();
    const hasValidExt = ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!hasValidExt) {
      setLocalError("Unsupported file type. Please upload a PDF, DOCX, TXT, or MD file.");
      return;
    }

    if (file.size === 0) {
      setLocalError("The selected file is empty.");
      return;
    }

    if (file.size > MAX_SIZE_BYTES) {
      setLocalError("File exceeds the 20 MB maximum size limit.");
      return;
    }

    onFileSelected(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    validateAndEmit(e.dataTransfer.files?.[0]);
  };

  const activeStepIdx = PIPELINE_STEPS.findIndex((s) => s.key === stage);
  const displayedError = localError || error;

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isProcessing) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => !isProcessing && inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !isProcessing) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`relative rounded-2xl border-2 border-dashed p-6 transition-all ${
          isProcessing
            ? "cursor-wait border-indigo-500/50 bg-slate-900/80"
            : isDragging
              ? "cursor-copy border-indigo-400 bg-indigo-500/10"
              : "cursor-pointer border-slate-700/80 bg-slate-900/50 hover:border-indigo-500/60 hover:bg-slate-900/80"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,.txt,.md,application/pdf,text/plain,text/markdown"
          className="hidden"
          onChange={(e) => {
            validateAndEmit(e.target.files?.[0]);
            e.target.value = "";
          }}
        />

        {!isProcessing ? (
          <div className="flex flex-col items-center justify-center gap-3 text-center sm:flex-row sm:text-left">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30">
              <FileUp className="h-6 w-6" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-slate-100">
                Drop a document here, or <span className="text-indigo-400">browse files</span>
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Supports digital &amp; scanned PDF (auto-OCR), DOCX, TXT, and MD up to 20 MB
              </p>
            </div>
            <span className="inline-flex items-center rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm">
              Analyze Document
            </span>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 text-sm font-medium text-indigo-300">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
              <span>{PIPELINE_STEPS[activeStepIdx]?.label ?? "Processing document..."}</span>
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              {PIPELINE_STEPS.map((step, index) => {
                const isDone = index < activeStepIdx;
                const isCurrent = index === activeStepIdx;
                return (
                  <div
                    key={step.key}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                      isDone
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                        : isCurrent
                          ? "border-indigo-500/50 bg-indigo-500/15 text-indigo-200"
                          : "border-slate-800 bg-slate-950/50 text-slate-500"
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    ) : isCurrent ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-indigo-400" />
                    ) : (
                      <span className="shrink-0">{step.icon}</span>
                    )}
                    <span className="truncate">{step.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {displayedError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span className="flex-1">{displayedError}</span>
          <button
            type="button"
            onClick={() => {
              setLocalError(null);
              onDismissError();
            }}
            className="text-rose-300 underline hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
};
