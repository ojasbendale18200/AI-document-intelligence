"use client";

import { ChangeEvent, RefObject } from "react";
import { formatFileSize } from "@/src/lib/format";

interface DocumentUploadCardProps {
  fileInputRef: RefObject<HTMLInputElement | null>;
  selectedFile: File | null;
  uploading: boolean;
  processingId: string | null;
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onUpload: (runWorkflowAfter: boolean) => void;
}

export default function DocumentUploadCard({
  fileInputRef,
  selectedFile,
  uploading,
  processingId,
  onFileChange,
  onUpload,
}: DocumentUploadCardProps) {
  const canSubmitUpload = Boolean(selectedFile) && !uploading;

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
      <div className="mb-4">
        <h2 className="text-base font-bold text-slate-900">
          Upload a PDF Invoice
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Select a PDF file up to 10 MB. Upload &amp; Process stays disabled
          until a valid PDF is selected.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,.pdf"
          onChange={onFileChange}
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
        />

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onUpload(false)}
            disabled={!canSubmitUpload}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 shadow-xs hover:bg-slate-50 disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:shadow-none disabled:cursor-not-allowed transition-colors"
          >
            {uploading && !processingId ? "Uploading..." : "Upload Only"}
          </button>

          <button
            type="button"
            onClick={() => onUpload(true)}
            disabled={!canSubmitUpload}
            className="rounded-xl bg-[#6d28d9] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-[#5b21b6] disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none disabled:cursor-not-allowed transition-colors"
          >
            {uploading && processingId
              ? "Uploading & Processing..."
              : "Upload & Process"}
          </button>
        </div>
      </div>

      {selectedFile && (
        <p className="mt-2.5 text-xs font-medium text-slate-600">
          Selected: <span className="font-bold">{selectedFile.name}</span> (
          {formatFileSize(selectedFile.size)})
        </p>
      )}
    </section>
  );
}
