"use client";

import { formatMoney } from "@/src/lib/format";
import type {
  CurrencySummary,
  OverviewAnalytics,
  ProcessingAnalytics,
  ReviewAnalytics,
} from "@/src/types/analytics";

export function KpiCard({
  icon,
  iconBg,
  iconColor,
  label,
  value,
  subtext,
  tooltip,
  trend,
}: {
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  label: string;
  value: string;
  subtext: string;
  tooltip?: string;
  trend: "up" | "down";
}) {
  return (
    <div
      title={tooltip}
      className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs flex items-start gap-3"
    >
      <div
        className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${iconBg} ${iconColor}`}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1">
          <p className="text-[11px] font-semibold text-slate-600 truncate">
            {label}
          </p>
          {tooltip && (
            <span
              title={tooltip}
              className="inline-flex h-3.5 w-3.5 flex-shrink-0 items-center justify-center rounded-full bg-slate-100 text-[9px] font-bold text-slate-500 cursor-help"
            >
              i
            </span>
          )}
        </div>
        <p className="text-xl font-bold text-slate-900 mt-0.5 tracking-tight truncate">
          {value}
        </p>
        <div className="flex items-center gap-1 mt-1">
          <svg
            width="11"
            height="11"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-emerald-600 flex-shrink-0"
          >
            {trend === "up" ? (
              <>
                <line x1="12" y1="19" x2="12" y2="5" />
                <polyline points="5 12 12 5 19 12" />
              </>
            ) : (
              <>
                <line x1="12" y1="5" x2="12" y2="19" />
                <polyline points="19 12 12 19 5 12" />
              </>
            )}
          </svg>
          <span className="text-[11px] font-semibold text-emerald-600 truncate">
            {subtext}
          </span>
        </div>
      </div>
    </div>
  );
}

interface AnalyticsKpiGridProps {
  overview: OverviewAnalytics;
  processing: ProcessingAnalytics;
  reviews: ReviewAnalytics;
  currencySummary?: CurrencySummary[];
}

export default function AnalyticsKpiGrid({
  overview,
  processing,
  reviews,
  currencySummary = [],
}: AnalyticsKpiGridProps) {
  const totalDocs = overview.documents.total;
  const successRate = processing.summary.successRate;
  const finishedSteps = processing.summary.completed + processing.summary.failed;
  const approvalRate = reviews.summary.approvalRate;
  const avgReviewHours = reviews.summary.averageResolutionTimeHours;
  const failedDocs = overview.documents.failed;

  const formattedTotalValue =
    currencySummary.length > 1
      ? currencySummary
          .map((c) => formatMoney(c.totalInvoiceValue, c.currency, 0))
          .join(" | ")
      : currencySummary.length === 1
        ? formatMoney(
            currencySummary[0].totalInvoiceValue,
            currencySummary[0].currency,
            0
          )
        : formatMoney(overview.financial.totalInvoiceValue, "INR", 0);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
      <KpiCard
        icon={
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
          </svg>
        }
        iconBg="bg-indigo-50"
        iconColor="text-indigo-600"
        label="Total Documents"
        value={totalDocs.toLocaleString()}
        subtext="Active in selected period"
        tooltip="Total active (non-deleted) documents uploaded in the selected date range."
        trend="up"
      />
      <KpiCard
        icon={
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="12 2 2 7 12 12 22 7 12 2" />
            <polyline points="2 17 12 22 22 17" />
            <polyline points="2 12 12 17 22 12" />
          </svg>
        }
        iconBg="bg-emerald-50"
        iconColor="text-emerald-600"
        label="Step Success Rate"
        value={`${successRate}%`}
        subtext={`${processing.summary.completed} / ${finishedSteps} finished steps`}
        tooltip={`Calculated as Completed Steps (${processing.summary.completed}) ÷ Finished Steps (${finishedSteps}) × 100 across all pipeline runs.`}
        trend="up"
      />
      <KpiCard
        icon={
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
        }
        iconBg="bg-blue-50"
        iconColor="text-blue-600"
        label="Review Approval"
        value={`${approvalRate}%`}
        subtext={`${reviews.summary.approved} / ${reviews.summary.resolved} resolved`}
        tooltip={`Calculated as Approved Reviews (${reviews.summary.approved}) ÷ Total Resolved Reviews (${reviews.summary.resolved}) × 100.`}
        trend="up"
      />
      <KpiCard
        icon={
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <ellipse cx="12" cy="5" rx="9" ry="3" />
            <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
            <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
          </svg>
        }
        iconBg="bg-amber-50"
        iconColor="text-amber-500"
        label="Total Invoice Value"
        value={formattedTotalValue}
        subtext={
          currencySummary.length > 1
            ? `${overview.financial.invoiceCount} invoices (${currencySummary.length} currencies)`
            : `${overview.financial.invoiceCount} invoices`
        }
        tooltip="Total value across extracted invoices in the selected period. See Financial Summary for per-currency breakdowns."
        trend="up"
      />
      <KpiCard
        icon={
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
        }
        iconBg="bg-purple-50"
        iconColor="text-purple-600"
        label="Avg. Review Time"
        value={`${avgReviewHours} hrs`}
        subtext={`${reviews.summary.resolved} resolved`}
        tooltip="Average time between review task creation and resolution."
        trend="down"
      />
      <KpiCard
        icon={
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        }
        iconBg="bg-red-50"
        iconColor="text-red-500"
        label="Failed Documents"
        value={failedDocs.toLocaleString()}
        subtext={`${processing.summary.failed} failed step attempts`}
        tooltip={`Documents whose current overall status is FAILED (${failedDocs}), vs. ${processing.summary.failed} failed processing step attempts across runs.`}
        trend="down"
      />
    </div>
  );
}
