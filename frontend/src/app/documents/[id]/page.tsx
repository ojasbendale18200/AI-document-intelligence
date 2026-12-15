"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/src/context/AuthContext";

import BannerAlert from "@/src/components/ui/BannerAlert";
import StatusBadge from "@/src/components/ui/StatusBadge";
import PipelineStepControls, {
  type PipelineStepKey,
} from "@/src/components/documents/PipelineStepControls";
import DocumentInvoiceTab from "@/src/components/documents/DocumentInvoiceTab";
import InvoicePdfViewer from "@/src/components/reviews/InvoicePdfViewer";
import AuditTimeline from "@/src/components/reviews/AuditTimeline";
import ProcessingHistory from "@/src/components/reviews/ProcessingHistory";

import {
  getDocumentById,
  getDocumentJobStatus,
  extractDocumentText,
  analyzeDocumentInvoice,
  validateDocumentInvoice,
  matchDocumentPurchaseOrder,
  processDocumentWorkflow,
  type DocumentJobStatusResponse,
} from "@/src/lib/api/documents";

import type { DocumentRecord } from "@/src/types/document";

type DetailTab = "invoice" | "text" | "pdf";

export default function DocumentDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { hasPermission } = useAuth();
  const documentId = params.id;

  const [doc, setDoc] = useState<DocumentRecord | null>(null);
  const [jobStatus, setJobStatus] =
    useState<DocumentJobStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<DetailTab>("invoice");
  const [runningStep, setRunningStep] = useState<
    PipelineStepKey | "pipeline" | null
  >(null);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadDocument = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getDocumentById(documentId);
      setDoc(data);
      if (
        data.status === "QUEUED" ||
        data.status === "PROCESSING" ||
        data.status === "FAILED"
      ) {
        const js = await getDocumentJobStatus(documentId).catch(() => null);
        setJobStatus(js);
      } else {
        setJobStatus(null);
      }
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to load document.",
      });
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    void loadDocument();
  }, [loadDocument]);

  useEffect(() => {
    if (!doc || (doc.status !== "QUEUED" && doc.status !== "PROCESSING")) {
      return;
    }
    const timer = setInterval(() => {
      void Promise.all([
        getDocumentById(documentId),
        getDocumentJobStatus(documentId).catch(() => null),
      ])
        .then(([data, js]) => {
          setDoc(data);
          setJobStatus(js);
        })
        .catch(() => {});
    }, 2500);
    return () => clearInterval(timer);
  }, [doc, documentId]);

  async function runAction(
    step: PipelineStepKey | "pipeline",
    fn: () => Promise<unknown>,
    successMsg: string
  ) {
    try {
      setRunningStep(step);
      setBanner(null);
      await fn();
      setBanner({ type: "success", text: successMsg });
      await loadDocument();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Step execution failed.",
      });
    } finally {
      setRunningStep(null);
    }
  }

  function handleStepClick(step: PipelineStepKey) {
    if (!doc) return;
    const actions: Record<
      PipelineStepKey,
      { fn: () => Promise<unknown>; msg: string }
    > = {
      extract: {
        fn: () => extractDocumentText(doc.id),
        msg: "PDF text extracted successfully.",
      },
      analyze: {
        fn: () => analyzeDocumentInvoice(doc.id),
        msg: "AI invoice extraction completed.",
      },
      validate: {
        fn: () => validateDocumentInvoice(doc.id),
        msg: "Financial validation completed.",
      },
      match: {
        fn: () => matchDocumentPurchaseOrder(doc.id),
        msg: "Purchase order matching completed.",
      },
    };
    const action = actions[step];
    void runAction(step, action.fn, action.msg);
  }

  if (loading && !doc) {
    return (
      <div className="flex h-64 items-center justify-center text-sm font-medium text-slate-500">
        Loading document details...
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="space-y-4">
        <BannerAlert type="error" text={banner?.text ?? "Document not found."} />
        <button
          type="button"
          onClick={() => router.push("/")}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          ← Back to Documents
        </button>
      </div>
    );
  }

  const latestReview = doc.reviewTasks?.[0] ?? null;

  return (
    <div className="space-y-5 pb-12">
      {/* ── Breadcrumb & Header ─────────────── */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1.5">
            <Link href="/" className="hover:text-slate-800 transition-colors">
              Documents
            </Link>
            <span className="text-slate-300">›</span>
            <span className="font-semibold text-slate-800">{doc.filename}</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {doc.filename}
            </h1>
            <StatusBadge status={doc.status} className="px-3 text-xs" />
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Uploaded {new Date(doc.createdAt).toLocaleString()} •{" "}
            {(doc.size / 1024).toFixed(1)} KB
            {doc.pageCount ? ` • ${doc.pageCount} page(s)` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {latestReview && (
            <Link
              href={`/reviews/${latestReview.id}`}
              className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs sm:text-sm font-bold text-amber-800 hover:bg-amber-100 transition-colors"
            >
              Open Review ({latestReview.status})
            </Link>
          )}

          {hasPermission("DOCUMENT_PROCESS") && (
            <button
              type="button"
              disabled={runningStep !== null}
              onClick={() =>
                void runAction(
                  "pipeline",
                  () => processDocumentWorkflow(doc.id),
                  "Document queued for background processing."
                )
              }
              className="rounded-xl bg-[#6d28d9] px-5 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-[#5b21b6] disabled:opacity-50 transition-colors"
            >
              {runningStep === "pipeline"
                ? "Running Pipeline..."
                : "Run Full Pipeline"}
            </button>
          )}
        </div>
      </div>

      {banner && <BannerAlert type={banner.type} text={banner.text} />}

      {(doc.status === "QUEUED" ||
        doc.status === "PROCESSING" ||
        (doc.status === "FAILED" && jobStatus?.job)) && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium ${
            doc.status === "FAILED"
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-indigo-200 bg-indigo-50 text-indigo-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {doc.status !== "FAILED" && (
              <span className="h-2 w-2 rounded-full bg-indigo-600 animate-pulse" />
            )}
            <span>
              {doc.status === "FAILED"
                ? `Background job failed: ${
                    jobStatus?.job?.failedReason ?? "Unknown error"
                  }`
                : doc.status === "QUEUED"
                  ? "Queued in Redis — waiting for background worker..."
                  : "Background worker is executing the LangGraph pipeline..."}
            </span>
          </div>
          {jobStatus?.job && (
            <span className="rounded-md bg-white/80 px-2 py-0.5 text-[11px] font-bold">
              State: {jobStatus.job.state} • Attempt{" "}
              {Math.max(1, jobStatus.job.attemptsMade)}/
              {jobStatus.job.maxAttempts}
            </span>
          )}
        </div>
      )}

      {hasPermission("DOCUMENT_PROCESS") && (
        <PipelineStepControls
          doc={doc}
          runningStep={runningStep}
          onRunStep={handleStepClick}
        />
      )}

      {/* ── Main Content Grid ───────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center gap-2">
            {(
              [
                { id: "invoice", label: "Extracted Invoice" },
                { id: "text", label: "Extracted Text" },
                { id: "pdf", label: "PDF Preview" },
              ] as { id: DetailTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all ${
                  activeTab === tab.id
                    ? "bg-[#ede9fe] text-[#4f46e5] shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === "invoice" && (
            <DocumentInvoiceTab invoice={doc.invoice ?? null} />
          )}

          {activeTab === "text" && (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Extracted PDF Text
                </h3>
                {doc.extractedAt && (
                  <span className="text-xs text-slate-500">
                    Extracted {new Date(doc.extractedAt).toLocaleString()}
                  </span>
                )}
              </div>
              {doc.extractedText ? (
                <pre className="max-h-[480px] overflow-auto rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs font-mono text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {doc.extractedText}
                </pre>
              ) : (
                <p className="py-10 text-center text-sm text-slate-500">
                  No text extracted yet. Click <strong>Extract Text</strong>{" "}
                  above.
                </p>
              )}
            </div>
          )}

          {activeTab === "pdf" && <InvoicePdfViewer documentId={doc.id} />}
        </div>

        <div className="lg:col-span-5 space-y-4">
          <ProcessingHistory documentId={doc.id} refreshKey={doc.updatedAt} />
          <AuditTimeline documentId={doc.id} refreshKey={doc.updatedAt} />
        </div>
      </div>
    </div>
  );
}
