"use client";

import type { DocumentRecord } from "@/src/types/document";

export type PipelineStepKey = "extract" | "analyze" | "validate" | "match";

interface PipelineStepControlsProps {
  doc: DocumentRecord;
  runningStep: PipelineStepKey | "pipeline" | null;
  onRunStep: (step: PipelineStepKey) => void;
}

export default function PipelineStepControls({
  doc,
  runningStep,
  onRunStep,
}: PipelineStepControlsProps) {
  const hasText = Boolean(doc.extractedText);
  const invoice = doc.invoice ?? null;
  const validationIssues = Array.isArray(invoice?.validationIssues)
    ? invoice.validationIssues
    : [];

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
      <h2 className="text-sm font-bold text-slate-900 mb-3">
        Document Processing Pipeline (Manual Step Controls)
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <PipelineStepCard
          stepNum={1}
          title="PDF Text Extraction"
          done={hasText}
          statusLabel={
            hasText ? `${doc.pageCount ?? 1} page(s) extracted` : "Not run"
          }
          buttonLabel={hasText ? "Re-extract Text" : "Extract Text"}
          loading={runningStep === "extract"}
          disabled={runningStep !== null}
          onClick={() => onRunStep("extract")}
        />

        <PipelineStepCard
          stepNum={2}
          title="AI Invoice Extraction"
          done={Boolean(invoice)}
          statusLabel={
            invoice
              ? `Extracted ${invoice.invoiceNumber ?? "invoice"}`
              : hasText
                ? "Ready to run"
                : "Requires text"
          }
          buttonLabel={invoice ? "Re-run AI Extract" : "Run AI Extraction"}
          loading={runningStep === "analyze"}
          disabled={runningStep !== null || !hasText}
          onClick={() => onRunStep("analyze")}
        />

        <PipelineStepCard
          stepNum={3}
          title="Financial Validation"
          done={invoice?.validatedAt !== null && invoice?.validatedAt !== undefined}
          statusLabel={
            invoice?.validatedAt
              ? invoice.validationPassed
                ? "Validation passed"
                : `${validationIssues.length} issue(s) found`
              : invoice
                ? "Ready to validate"
                : "Requires AI extract"
          }
          buttonLabel="Validate Totals"
          loading={runningStep === "validate"}
          disabled={runningStep !== null || !invoice}
          onClick={() => onRunStep("validate")}
        />

        <PipelineStepCard
          stepNum={4}
          title="Purchase Order Match"
          done={Boolean(invoice?.purchaseOrderMatch)}
          statusLabel={
            invoice?.purchaseOrderMatch
              ? `Status: ${invoice.purchaseOrderMatch.status}`
              : invoice
                ? "Ready to match"
                : "Requires AI extract"
          }
          buttonLabel="Match PO"
          loading={runningStep === "match"}
          disabled={runningStep !== null || !invoice}
          onClick={() => onRunStep("match")}
        />
      </div>
    </section>
  );
}

function PipelineStepCard({
  stepNum,
  title,
  done,
  statusLabel,
  buttonLabel,
  loading,
  disabled,
  onClick,
}: {
  stepNum: number;
  title: string;
  done: boolean;
  statusLabel: string;
  buttonLabel: string;
  loading: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
            {stepNum}
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              done
                ? "bg-emerald-100 text-emerald-700"
                : "bg-slate-200 text-slate-600"
            }`}
          >
            {done ? "Done" : "Pending"}
          </span>
        </div>
        <h3 className="text-xs font-bold text-slate-900 mt-2.5">{title}</h3>
        <p className="text-[11px] text-slate-500 mt-0.5 truncate">
          {statusLabel}
        </p>
      </div>

      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        className="mt-3 w-full rounded-lg border border-indigo-200 bg-white py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
      >
        {loading ? "Running..." : buttonLabel}
      </button>
    </div>
  );
}
