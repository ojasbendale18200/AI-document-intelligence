"use client";

import Link from "next/link";
import StatusBadge from "@/src/components/ui/StatusBadge";
import { getAccessToken, getApiBaseUrl } from "@/src/lib/api/client";
import { formatFileSize } from "@/src/lib/format";
import type { DocumentRecord } from "@/src/types/document";

function getProcessingProgress(doc: DocumentRecord): {
  completed: number;
  total: number;
} {
  const total = 4;
  let completed = 0;
  if (doc.extractedAt || doc.extractedText) completed += 1;
  if (doc.invoice) completed += 1;
  if (doc.invoice?.validatedAt) completed += 1;
  if (doc.invoice?.purchaseOrderMatch) completed += 1;

  if (
    completed < 4 &&
    (doc.status === "PO_MATCHED" ||
      doc.status === "APPROVED" ||
      doc.status === "COMPLETED")
  ) {
    completed = 4;
  } else if (completed < 3 && doc.status === "REVIEW_REQUIRED") {
    completed = Math.max(completed, 3);
  }

  return { completed, total };
}

interface DocumentsTableProps {
  documents: DocumentRecord[];
  loading: boolean;
  processingId: string | null;
  searchQuery: string;
  statusFilter: string;
  canProcess?: boolean;
  canDelete?: boolean;
  onSearchChange: (value: string) => void;
  onStatusFilterChange: (value: string) => void;
  onRefresh: () => void;
  onRunPipeline: (doc: DocumentRecord) => void;
  onRequestDelete: (doc: DocumentRecord) => void;
}

export default function DocumentsTable({
  documents,
  loading,
  processingId,
  searchQuery,
  statusFilter,
  canProcess = true,
  canDelete = true,
  onSearchChange,
  onStatusFilterChange,
  onRefresh,
  onRunPipeline,
  onRequestDelete,
}: DocumentsTableProps) {
  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Uploaded Documents ({documents.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Click any document to inspect extracted text, AI fields, or run
            individual steps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search filename..."
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs sm:text-sm text-slate-700 focus:border-indigo-500 focus:outline-none w-44"
          />

          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs sm:text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="UPLOADED">UPLOADED</option>
            <option value="PROCESSING">PROCESSING</option>
            <option value="VALIDATION_PASSED">VALIDATION_PASSED</option>
            <option value="REVIEW_REQUIRED">REVIEW_REQUIRED</option>
            <option value="CORRECTION_REQUIRED">CORRECTION_REQUIRED</option>
            <option value="PO_MATCHED">PO_MATCHED</option>
            <option value="APPROVED">APPROVED</option>
            <option value="REJECTED">REJECTED</option>
            <option value="FAILED">FAILED</option>
          </select>

          <button
            type="button"
            onClick={onRefresh}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-slate-500">
          Loading documents...
        </div>
      ) : documents.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-500">
          No documents match your filter.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 pr-4">Document</th>
                <th className="py-3 pr-4">Size</th>
                <th className="py-3 pr-4">Processing Progress</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 pr-4">Uploaded</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {documents.map((doc) => {
                const isProcessing = processingId === doc.id;
                const progress = getProcessingProgress(doc);
                const pct = (progress.completed / progress.total) * 100;

                return (
                  <tr
                    key={doc.id}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="py-3.5 pr-4 font-semibold text-slate-900">
                      <Link
                        href={`/documents/${doc.id}`}
                        className="hover:text-[#6d28d9] transition-colors"
                      >
                        {doc.filename}
                      </Link>
                    </td>
                    <td className="py-3.5 pr-4 text-xs text-slate-600">
                      {formatFileSize(doc.size)}
                    </td>
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-2.5 min-w-[130px]">
                        <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden max-w-[80px]">
                          <div
                            className={`h-full rounded-full transition-all ${
                              doc.status === "FAILED"
                                ? "bg-red-500"
                                : progress.completed === 4
                                  ? "bg-emerald-500"
                                  : "bg-[#6d28d9]"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-xs font-semibold text-slate-700 tabular-nums">
                          {progress.completed}/{progress.total} stages
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 pr-4">
                      <StatusBadge status={doc.status} />
                    </td>
                    <td className="py-3.5 pr-4 text-xs text-slate-500">
                      {new Date(doc.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          href={`/documents/${doc.id}`}
                          className="rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
                        >
                          Open
                        </Link>

                        {canProcess && (
                          <button
                            type="button"
                            disabled={isProcessing}
                            onClick={() => onRunPipeline(doc)}
                            className="rounded-lg bg-[#6d28d9] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#5b21b6] disabled:opacity-50 transition-colors"
                          >
                            {isProcessing ? "Running..." : "Process"}
                          </button>
                        )}

                        <a
                          href={`${getApiBaseUrl()}/api/documents/${doc.id}/download${
                            getAccessToken() ? `?token=${encodeURIComponent(getAccessToken()!)}` : ""
                          }`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                        >
                          Download
                        </a>

                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => onRequestDelete(doc)}
                            className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
