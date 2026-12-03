"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import {
  getOverviewAnalytics,
  getProcessingAnalytics,
  getFinancialAnalytics,
  getReviewAnalytics,
  getTrendsAnalytics,
} from "@/src/lib/api/analytics";

import type {
  OverviewAnalytics,
  ProcessingAnalytics,
  FinancialAnalytics,
  ReviewAnalytics,
  TrendsAnalytics,
  GroupBy,
} from "@/src/types/analytics";

/* ══════════════════════════════════════════════
   TYPES & HELPERS
   ══════════════════════════════════════════════ */

type AnalyticsTab =
  | "overview"
  | "processing"
  | "reviews"
  | "financial"
  | "trends";

function toLocalDateInputValue(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatPeriodLabel(iso: string, groupBy: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  if (groupBy === "day" || groupBy === "week") {
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

function formatAxisValue(val: number): string {
  if (val >= 100000) return `${(val / 100000).toFixed(0)}L`;
  if (val >= 1000) return `${(val / 1000).toFixed(0)}K`;
  return val.toLocaleString("en-IN");
}

function formatMoney(val: number, currency = "INR"): string {
  const code = !currency || currency === "UNKNOWN" ? "INR" : currency;
  try {
    return new Intl.NumberFormat(code === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency: code,
      maximumFractionDigits: 0,
    }).format(val);
  } catch {
    return `₹${Math.round(val).toLocaleString("en-IN")}`;
  }
}

/* ══════════════════════════════════════════════
   FALLBACK DATA (ONLY IF API UNREACHABLE)
   ══════════════════════════════════════════════ */

const EMPTY_OVERVIEW: OverviewAnalytics = {
  documents: {
    total: 0,
    uploaded: 0,
    processing: 0,
    completed: 0,
    reviewRequired: 0,
    approved: 0,
    rejected: 0,
    failed: 0,
  },
  reviews: {
    pending: 0,
    inProgress: 0,
    resolved: 0,
    approved: 0,
    rejected: 0,
    correctionRequested: 0,
  },
  financial: {
    invoiceCount: 0,
    totalInvoiceValue: 0,
    averageInvoiceValue: 0,
  },
};

const EMPTY_PROCESSING: ProcessingAnalytics = {
  summary: {
    totalSteps: 0,
    completed: 0,
    failed: 0,
    skipped: 0,
    processing: 0,
    pending: 0,
    successRate: 0,
    averageDurationMs: 0,
  },
  stepPerformance: [],
};

const EMPTY_REVIEW: ReviewAnalytics = {
  summary: {
    totalReviews: 0,
    pending: 0,
    inProgress: 0,
    resolved: 0,
    approved: 0,
    rejected: 0,
    correctionRequested: 0,
    approvalRate: 0,
    averageResolutionTimeHours: 0,
  },
  reasonDistribution: [],
};

const EMPTY_FINANCIAL: FinancialAnalytics = {
  summary: { totalInvoices: 0 },
  currencySummary: [],
  topSuppliers: [],
};

const EMPTY_TRENDS: TrendsAnalytics = {
  groupBy: "month",
  documents: [],
  processing: [],
  reviews: [],
  financial: [],
};

/* ══════════════════════════════════════════════
   MAIN COMPONENT
   ══════════════════════════════════════════════ */

export default function AnalyticsDashboard() {
  /* ── Tab & Filter state ─────────────────── */
  const [activeTab, setActiveTab] = useState<AnalyticsTab>("overview");
  const [groupBy, setGroupBy] = useState<GroupBy>("month");
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 3);
    d.setDate(1);
    return toLocalDateInputValue(d);
  });
  const [endDate, setEndDate] = useState(() => toLocalDateInputValue(new Date()));

  /* ── Data state ─────────────────────────── */
  const [overview, setOverview] = useState<OverviewAnalytics | null>(null);
  const [processing, setProcessing] = useState<ProcessingAnalytics | null>(
    null
  );
  const [financial, setFinancial] = useState<FinancialAnalytics | null>(null);
  const [reviewAnalytics, setReviewAnalytics] =
    useState<ReviewAnalytics | null>(null);
  const [trends, setTrends] = useState<TrendsAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    const filters = {
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      groupBy,
    };
    try {
      const [ov, pr, fi, rv, tr] = await Promise.all([
        getOverviewAnalytics(filters),
        getProcessingAnalytics(filters),
        getFinancialAnalytics(filters),
        getReviewAnalytics(filters),
        getTrendsAnalytics(filters),
      ]);
      setOverview(ov);
      setProcessing(pr);
      setFinancial(fi);
      setReviewAnalytics(rv);
      setTrends(tr);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load analytics from backend."
      );
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, groupBy]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  /* ── Resolved data ──────────────────────── */
  const ov = overview ?? EMPTY_OVERVIEW;
  const pr = processing ?? EMPTY_PROCESSING;
  const fi = financial ?? EMPTY_FINANCIAL;
  const rv = reviewAnalytics ?? EMPTY_REVIEW;
  const tr = trends ?? EMPTY_TRENDS;

  /* ── KPI values ─────────────────────────── */
  const totalDocs = ov.documents.total;
  const successRate = pr.summary.successRate;
  const approvalRate = rv.summary.approvalRate;
  const avgReviewHours = rv.summary.averageResolutionTimeHours;
  const totalInvValue = ov.financial.totalInvoiceValue;
  const failedDocs = ov.documents.failed;

  /* ── Chart data: Document Upload Trend ──── */
  const docChartData = useMemo(
    () =>
      tr.documents.map((d) => ({
        name: formatPeriodLabel(d.period, tr.groupBy),
        Documents: d.count,
      })),
    [tr]
  );

  /* ── Chart data: Status Distribution Donut ─ */
  const statusDistribution = useMemo(() => {
    const completedCount = ov.documents.completed + ov.documents.approved;
    const processingCount = ov.documents.processing;
    const reviewReqCount = ov.documents.reviewRequired;
    const uploadedCount = ov.documents.uploaded;
    const failedCount = ov.documents.failed + ov.documents.rejected;

    const total =
      completedCount +
      processingCount +
      reviewReqCount +
      uploadedCount +
      failedCount;

    const items = [
      {
        name: "Completed",
        value: completedCount,
        color: "#22c55e",
        pct: total > 0 ? ((completedCount / total) * 100).toFixed(1) : "0.0",
      },
      {
        name: "Processing",
        value: processingCount,
        color: "#3b82f6",
        pct: total > 0 ? ((processingCount / total) * 100).toFixed(1) : "0.0",
      },
      {
        name: "Review Required",
        value: reviewReqCount,
        color: "#eab308",
        pct: total > 0 ? ((reviewReqCount / total) * 100).toFixed(1) : "0.0",
      },
      {
        name: "Uploaded",
        value: uploadedCount,
        color: "#8b5cf6",
        pct: total > 0 ? ((uploadedCount / total) * 100).toFixed(1) : "0.0",
      },
      {
        name: "Failed",
        value: failedCount,
        color: "#ef4444",
        pct: total > 0 ? ((failedCount / total) * 100).toFixed(1) : "0.0",
      },
    ];

    const nonZero = items.filter((i) => i.value > 0);
    return {
      items,
      pieData:
        nonZero.length > 0
          ? nonZero
          : [{ name: "No Data", value: 1, color: "#e2e8f0", pct: "0.0" }],
      total: totalDocs,
    };
  }, [ov.documents, totalDocs]);

  /* ── Chart data: Processing Trend ───────── */
  const procChartData = useMemo(() => {
    const periodMap: Record<
      string,
      { name: string; Completed: number; Failed: number }
    > = {};
    for (const item of tr.processing) {
      const name = formatPeriodLabel(item.period, tr.groupBy);
      if (!periodMap[item.period]) {
        periodMap[item.period] = { name, Completed: 0, Failed: 0 };
      }
      if (item.status === "COMPLETED") periodMap[item.period].Completed = item.count;
      if (item.status === "FAILED") periodMap[item.period].Failed = item.count;
    }
    return Object.values(periodMap);
  }, [tr]);

  /* ── Chart data: Review Decision Trend ──── */
  const reviewChartData = useMemo(() => {
    const periodMap: Record<
      string,
      { name: string; Approved: number; Rejected: number; Correction: number }
    > = {};
    for (const item of tr.reviews) {
      const name = formatPeriodLabel(item.period, tr.groupBy);
      if (!periodMap[item.period]) {
        periodMap[item.period] = {
          name,
          Approved: 0,
          Rejected: 0,
          Correction: 0,
        };
      }
      if (item.decision === "APPROVE") periodMap[item.period].Approved = item.count;
      if (item.decision === "REJECT") periodMap[item.period].Rejected = item.count;
      if (item.decision === "CORRECT") periodMap[item.period].Correction = item.count;
    }
    return Object.values(periodMap);
  }, [tr]);

  /* ── Chart data: Invoice Spending Trend ─── */
  const spendChartData = useMemo(() => {
    const periodMap: Record<string, Record<string, number> & { name: string }> =
      {};
    const currencies = new Set<string>();
    for (const item of tr.financial) {
      const name = formatPeriodLabel(item.period, tr.groupBy);
      if (!periodMap[item.period]) {
        periodMap[item.period] = { name } as Record<string, number> & {
          name: string;
        };
      }
      periodMap[item.period][item.currency] = item.totalValue;
      currencies.add(item.currency);
    }
    return {
      data: Object.values(periodMap),
      currencies: Array.from(currencies),
    };
  }, [tr]);

  /* ── Financial & Supplier data ──────────── */
  const currencyList = fi.currencySummary;
  const topSuppliers = fi.topSuppliers.slice(0, 5);
  const maxSupplierValue =
    topSuppliers.length > 0 ? topSuppliers[0].totalInvoiceValue || 1 : 1;

  /* ── Top review reason ──────────────────── */
  const topReasonInfo = useMemo(() => {
    const sorted = [...rv.reasonDistribution].sort((a, b) => b.count - a.count);
    const total = sorted.reduce((sum, r) => sum + r.count, 0);
    const top = sorted[0];
    const pct =
      top && total > 0 ? ((top.count / total) * 100).toFixed(1) : "0.0";
    return {
      reasonCode: top?.reasonCode ?? "N/A",
      pct,
    };
  }, [rv.reasonDistribution]);

  /* ── Export handler ─────────────────────── */
  function handleExport() {
    const payload = {
      exportedAt: new Date().toISOString(),
      filters: { startDate, endDate, groupBy },
      overview: ov,
      processing: pr,
      reviews: rv,
      financial: fi,
      trends: tr,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `analytics-${startDate || "all"}-to-${endDate || "now"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  /* ══════════════════════════════════════════
     RENDER
     ══════════════════════════════════════════ */

  return (
    <div className="space-y-4 pb-8">
      {/* ── Page Header ─────────────────────── */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Analytics Dashboard
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Real-time insights into document processing, reviews, and financial
          performance.
        </p>
      </div>

      {/* ── Filter & Action Bar ─────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          {/* Date Range Picker */}
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm shadow-xs">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-slate-500 flex-shrink-0"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="border-none bg-transparent text-sm text-slate-700 font-medium focus:outline-none w-[122px]"
            />
            <span className="text-slate-400">–</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="border-none bg-transparent text-sm text-slate-700 font-medium focus:outline-none w-[122px]"
            />
          </div>

          {/* Group By Toggle */}
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-medium text-slate-600">Group by</span>
            <div className="flex rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden divide-x divide-slate-200">
              {(["day", "week", "month"] as GroupBy[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGroupBy(g)}
                  className={`px-4 py-1.5 text-sm font-semibold capitalize transition-colors ${
                    groupBy === g
                      ? "bg-[#6d28d9] text-white"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Export & Refresh */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-xs hover:bg-slate-50 transition-colors"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Export
          </button>

          <button
            type="button"
            onClick={() => void fetchAll()}
            disabled={loading}
            title="Refresh analytics"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-xs hover:bg-slate-50 hover:text-slate-900 transition-colors disabled:opacity-50"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={loading ? "animate-spin text-[#6d28d9]" : ""}
            >
              <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
              <path d="M21 3v5h-5" />
            </svg>
          </button>
        </div>
      </div>

      {/* ── Navigation Tabs ─────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <TabButton
          active={activeTab === "overview"}
          onClick={() => setActiveTab("overview")}
          label="Overview"
          icon={
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="14" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
            </svg>
          }
        />
        <TabButton
          active={activeTab === "processing"}
          onClick={() => setActiveTab("processing")}
          label="Document Processing"
          icon={
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="12 2 2 7 12 12 22 7 12 2" />
              <polyline points="2 17 12 22 22 17" />
              <polyline points="2 12 12 17 22 12" />
            </svg>
          }
        />
        <TabButton
          active={activeTab === "reviews"}
          onClick={() => setActiveTab("reviews")}
          label="Reviews"
          icon={
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          }
        />
        <TabButton
          active={activeTab === "financial"}
          onClick={() => setActiveTab("financial")}
          label="Financial"
          icon={
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <ellipse cx="12" cy="5" rx="9" ry="3" />
              <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
              <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
            </svg>
          }
        />
        <TabButton
          active={activeTab === "trends"}
          onClick={() => setActiveTab("trends")}
          label="Trends"
          icon={
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
              <polyline points="16 7 22 7 22 13" />
            </svg>
          }
        />
      </div>

      {/* ── Error Banner ────────────────────── */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      {/* ── 6 KPI Cards (Overview & Top Summary) ── */}
      {activeTab === "overview" && (
        <>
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
              subtext="Selected period"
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
              label="Processing Success"
              value={`${successRate}%`}
              subtext={`${pr.summary.completed} completed`}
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
              subtext={`${rv.summary.approved} approved`}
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
              value={formatMoney(totalInvValue)}
              subtext={`${ov.financial.invoiceCount} invoices`}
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
              subtext={`${rv.summary.resolved} resolved`}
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
              subtext={`${pr.summary.failed} failed steps`}
              trend="down"
            />
          </div>

          {/* ── Row 1: Document Upload Trend + Processing Status Distribution ── */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Document Upload Trend */}
            <div className="lg:col-span-7 relative rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-start gap-2.5">
                  <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 mt-0.5">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 tracking-tight">
                      Document Upload Trend
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Number of documents uploaded over time.
                    </p>
                  </div>
                </div>
                <span className="rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 text-xs font-bold text-[#6d28d9]">
                  Total: {totalDocs.toLocaleString()}
                </span>
              </div>

              <DocumentUploadChart data={docChartData} />
            </div>

            {/* Processing Status Distribution */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs flex flex-col justify-between">
              <div className="flex items-center gap-2.5 mb-2">
                <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-purple-50 text-purple-600">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="20" x2="18" y2="10" />
                    <line x1="12" y1="20" x2="12" y2="4" />
                    <line x1="6" y1="20" x2="6" y2="14" />
                  </svg>
                </div>
                <h3 className="text-base font-bold text-slate-900 tracking-tight">
                  Processing Status Distribution
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-3 flex-1">
                {/* Donut Chart */}
                <div className="relative h-[195px] w-full flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusDistribution.pieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={80}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {statusDistribution.pieData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          borderRadius: 10,
                          border: "1px solid #e2e8f0",
                          fontSize: 12,
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-xl font-bold text-slate-900 leading-none">
                      {statusDistribution.total.toLocaleString()}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500 mt-1">
                      Documents
                    </span>
                  </div>
                </div>

                {/* Legend */}
                <div className="space-y-2.5">
                  {statusDistribution.items.map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full flex-shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="font-medium text-slate-700 truncate">
                          {item.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0 tabular-nums">
                        <span className="font-bold text-slate-900">
                          {item.pct}%
                        </span>
                        <span className="text-slate-400">({item.value})</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* ── Row 2: Review Decision Trend + Invoice Spending Trend ── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ChartCard
              title="Review Decision Trend"
              subtitle="Review outcomes over time."
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              }
              legend={
                <>
                  <LegendDot color="#22c55e" label="Approved" />
                  <LegendDot color="#ef4444" label="Rejected" />
                  <LegendDot color="#eab308" label="Correction" />
                </>
              }
            >
              <ReviewDecisionChart data={reviewChartData} />
            </ChartCard>

            <ChartCard
              title="Invoice Spending Trend"
              subtitle="Total invoice value by currency."
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
                  <polyline points="16 7 22 7 22 13" />
                </svg>
              }
              legend={
                <>
                  {spendChartData.currencies.map((c, i) => (
                    <LegendDot
                      key={c}
                      color={i === 0 ? "#6d28d9" : "#c4b5fd"}
                      label={c}
                    />
                  ))}
                </>
              }
            >
              <InvoiceSpendingChart
                data={spendChartData.data}
                currencies={spendChartData.currencies}
              />
            </ChartCard>
          </div>

          {/* ── Row 3: Financial Summary + Top Suppliers + Review Insights ── */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Financial Summary */}
            <div className="lg:col-span-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6d28d9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <ellipse cx="12" cy="5" rx="9" ry="3" />
                    <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
                    <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
                  </svg>
                  <h3 className="text-[15px] font-bold text-slate-900 tracking-tight">
                    Financial Summary
                  </h3>
                </div>

                {currencyList.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4">
                    No invoice currency data in this period.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {currencyList.map((curr) => (
                      <div
                        key={curr.currency}
                        className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                            {curr.currency === "USD" ? "$" : "₹"}
                          </span>
                          <span className="text-xs font-semibold text-slate-700">
                            {curr.currency}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            {formatMoney(curr.totalInvoiceValue, curr.currency)}
                          </span>
                          <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-600">
                            {curr.invoiceCount} inv
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-4 mt-4 border-t border-slate-100">
                <div>
                  <p className="text-[11px] font-medium text-slate-500">
                    Total Invoices
                  </p>
                  <p className="text-base font-bold text-slate-900 mt-0.5">
                    {ov.financial.invoiceCount.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">
                    Avg. Invoice Value
                  </p>
                  <p className="text-base font-bold text-slate-900 mt-0.5">
                    {formatMoney(ov.financial.averageInvoiceValue)}
                  </p>
                </div>
              </div>
            </div>

            {/* Top Suppliers (Top 5) */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <div className="flex items-center gap-2 mb-3.5">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6d28d9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                  <polyline points="9 22 9 12 15 12 15 22" />
                </svg>
                <h3 className="text-[15px] font-bold text-slate-900 tracking-tight">
                  Top Suppliers (Top 5)
                </h3>
              </div>

              <div className="grid grid-cols-12 items-center text-[11px] font-semibold text-slate-500 pb-2.5">
                <span className="col-span-4">Supplier</span>
                <span className="col-span-4" />
                <span className="col-span-2 text-right">Invoices</span>
                <span className="col-span-2 text-right">Total Value</span>
              </div>

              {topSuppliers.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">
                  No supplier spending data in this period.
                </p>
              ) : (
                <div className="space-y-3">
                  {topSuppliers.map((s) => {
                    const pct = Math.max(
                      8,
                      (s.totalInvoiceValue / maxSupplierValue) * 100
                    );
                    return (
                      <div
                        key={`${s.currency}-${s.supplierName}`}
                        className="grid grid-cols-12 items-center gap-2"
                      >
                        <span
                          className="col-span-4 text-xs font-medium text-slate-700 truncate"
                          title={s.supplierName}
                        >
                          {s.supplierName}
                        </span>
                        <div className="col-span-4 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#6d28d9] to-[#a855f7]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="col-span-2 text-xs font-semibold text-slate-700 text-right tabular-nums">
                          {s.invoiceCount}
                        </span>
                        <span className="col-span-2 text-xs font-bold text-slate-900 text-right tabular-nums">
                          {formatMoney(s.totalInvoiceValue, s.currency)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Review Insights */}
            <div className="lg:col-span-4 rounded-2xl border border-purple-100 bg-gradient-to-br from-[#f5f3ff] via-[#faf8ff] to-white p-5 shadow-xs">
              <div className="flex items-center gap-2 mb-4">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6d28d9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
                </svg>
                <h3 className="text-[15px] font-bold text-slate-900 tracking-tight">
                  Review Insights
                </h3>
              </div>

              <ul className="space-y-3">
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex-shrink-0 text-emerald-600">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                      <polyline points="22 4 12 14.01 9 11.01" />
                    </svg>
                  </span>
                  <span className="text-xs sm:text-[13px] text-slate-700 leading-snug">
                    Review approval rate is <strong>{approvalRate}%</strong> (
                    {rv.summary.approved} approved of {rv.summary.resolved} resolved).
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex-shrink-0 text-purple-600">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="12 6 12 12 16 14" />
                    </svg>
                  </span>
                  <span className="text-xs sm:text-[13px] text-slate-700 leading-snug">
                    Avg. review resolution time is{" "}
                    <strong>{avgReviewHours} hrs</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex-shrink-0 text-amber-600">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                      <line x1="12" y1="9" x2="12" y2="13" />
                      <line x1="12" y1="17" x2="12.01" y2="17" />
                    </svg>
                  </span>
                  <span className="text-xs sm:text-[13px] text-slate-700 leading-snug">
                    Most common review reason:{" "}
                    <strong>{topReasonInfo.reasonCode}</strong> (
                    {topReasonInfo.pct}%).
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex-shrink-0 text-indigo-600">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                  </span>
                  <span className="text-xs sm:text-[13px] text-slate-700 leading-snug">
                    Total reviews resolved:{" "}
                    <strong>{rv.summary.resolved.toLocaleString()}</strong> (
                    {rv.summary.pending} pending).
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </>
      )}

      {/* ── TAB: DOCUMENT PROCESSING ─────────── */}
      {activeTab === "processing" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <KpiCard
              icon={<span className="font-bold text-sm">#</span>}
              iconBg="bg-indigo-50"
              iconColor="text-indigo-600"
              label="Total Steps"
              value={pr.summary.totalSteps.toLocaleString()}
              subtext={`${pr.summary.completed} completed`}
              trend="up"
            />
            <KpiCard
              icon={<span className="font-bold text-sm">%</span>}
              iconBg="bg-emerald-50"
              iconColor="text-emerald-600"
              label="Success Rate"
              value={`${pr.summary.successRate}%`}
              subtext={`${pr.summary.failed} failed`}
              trend="up"
            />
            <KpiCard
              icon={<span className="font-bold text-sm">⏱</span>}
              iconBg="bg-purple-50"
              iconColor="text-purple-600"
              label="Avg Step Duration"
              value={`${(pr.summary.averageDurationMs / 1000).toFixed(2)} s`}
              subtext="Across all nodes"
              trend="down"
            />
            <KpiCard
              icon={<span className="font-bold text-sm">⏭</span>}
              iconBg="bg-amber-50"
              iconColor="text-amber-600"
              label="Skipped Steps"
              value={pr.summary.skipped.toLocaleString()}
              subtext={`${pr.summary.processing} in progress`}
              trend="down"
            />
          </div>

          <ChartCard
            title="Processing Trend"
            subtitle="Document processing steps by status over time."
            legend={
              <>
                <LegendDot color="#7c3aed" label="Completed" />
                <LegendDot color="#ef4444" label="Failed" />
              </>
            }
          >
            <ProcessingBarChart data={procChartData} />
          </ChartCard>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <h3 className="text-base font-bold text-slate-900 mb-3">
              Node Performance Breakdown
            </h3>
            {pr.stepPerformance.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">
                No step performance metrics recorded in this period.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-left font-semibold text-slate-500">
                      <th className="pb-2.5">Step Name</th>
                      <th className="pb-2.5 text-right">Completed</th>
                      <th className="pb-2.5 text-right">Failed</th>
                      <th className="pb-2.5 text-right">Skipped</th>
                      <th className="pb-2.5 text-right">Avg Duration</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pr.stepPerformance.map((s) => (
                      <tr key={s.stepName}>
                        <td className="py-2.5 font-semibold text-slate-800">
                          {s.stepName}
                        </td>
                        <td className="py-2.5 text-right text-emerald-600 font-bold">
                          {s.completed}
                        </td>
                        <td className="py-2.5 text-right text-red-600 font-bold">
                          {s.failed}
                        </td>
                        <td className="py-2.5 text-right text-slate-500">
                          {s.skipped}
                        </td>
                        <td className="py-2.5 text-right font-semibold text-slate-700">
                          {(s.averageDurationMs / 1000).toFixed(2)} s
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── TAB: REVIEWS ────────────────────── */}
      {activeTab === "reviews" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <KpiCard
              icon={<span className="font-bold text-sm">✓</span>}
              iconBg="bg-blue-50"
              iconColor="text-blue-600"
              label="Total Reviews"
              value={rv.summary.totalReviews.toLocaleString()}
              subtext={`${rv.summary.pending} pending`}
              trend="up"
            />
            <KpiCard
              icon={<span className="font-bold text-sm">%</span>}
              iconBg="bg-emerald-50"
              iconColor="text-emerald-600"
              label="Approval Rate"
              value={`${rv.summary.approvalRate}%`}
              subtext={`${rv.summary.approved} approved`}
              trend="up"
            />
            <KpiCard
              icon={<span className="font-bold text-sm">✕</span>}
              iconBg="bg-red-50"
              iconColor="text-red-500"
              label="Rejected / Correction"
              value={`${rv.summary.rejected + rv.summary.correctionRequested}`}
              subtext={`${rv.summary.rejected} rejected, ${rv.summary.correctionRequested} corrections`}
              trend="down"
            />
            <KpiCard
              icon={<span className="font-bold text-sm">⏱</span>}
              iconBg="bg-purple-50"
              iconColor="text-purple-600"
              label="Avg Resolution Time"
              value={`${rv.summary.averageResolutionTimeHours} hrs`}
              subtext={`${rv.summary.resolved} resolved`}
              trend="down"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ChartCard
              title="Review Decision Trend"
              subtitle="Review outcomes over time."
              legend={
                <>
                  <LegendDot color="#22c55e" label="Approved" />
                  <LegendDot color="#ef4444" label="Rejected" />
                  <LegendDot color="#eab308" label="Correction" />
                </>
              }
            >
              <ReviewDecisionChart data={reviewChartData} />
            </ChartCard>

            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <h3 className="text-base font-bold text-slate-900 mb-3">
                Review Reason Distribution
              </h3>
              {rv.reasonDistribution.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">
                  No review reasons recorded in this period.
                </p>
              ) : (
                <div className="space-y-3">
                  {rv.reasonDistribution.map((r) => (
                    <div
                      key={r.reasonCode}
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
                    >
                      <span className="text-xs font-semibold text-slate-700">
                        {r.reasonCode}
                      </span>
                      <span className="text-xs font-bold text-[#6d28d9]">
                        {r.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB: FINANCIAL ──────────────────── */}
      {activeTab === "financial" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <KpiCard
              icon={<span className="font-bold text-sm">₹</span>}
              iconBg="bg-amber-50"
              iconColor="text-amber-600"
              label="Total Invoice Value"
              value={formatMoney(ov.financial.totalInvoiceValue)}
              subtext={`${fi.summary.totalInvoices} invoices`}
              trend="up"
            />
            <KpiCard
              icon={<span className="font-bold text-sm">μ</span>}
              iconBg="bg-indigo-50"
              iconColor="text-indigo-600"
              label="Average Invoice Value"
              value={formatMoney(ov.financial.averageInvoiceValue)}
              subtext="Across selected period"
              trend="up"
            />
            <KpiCard
              icon={<span className="font-bold text-sm">#</span>}
              iconBg="bg-emerald-50"
              iconColor="text-emerald-600"
              label="Currencies Active"
              value={String(currencyList.length)}
              subtext={currencyList.map((c) => c.currency).join(", ") || "None"}
              trend="up"
            />
          </div>

          <ChartCard
            title="Invoice Spending Trend"
            subtitle="Total invoice value by currency."
            legend={
              <>
                {spendChartData.currencies.map((c, i) => (
                  <LegendDot
                    key={c}
                    color={i === 0 ? "#6d28d9" : "#c4b5fd"}
                    label={c}
                  />
                ))}
              </>
            }
          >
            <InvoiceSpendingChart
              data={spendChartData.data}
              currencies={spendChartData.currencies}
            />
          </ChartCard>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <h3 className="text-base font-bold text-slate-900 mb-3">
              Currency Breakdown
            </h3>
            {currencyList.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">
                No financial records in this period.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-left font-semibold text-slate-500">
                      <th className="pb-2.5">Currency</th>
                      <th className="pb-2.5 text-right">Invoices</th>
                      <th className="pb-2.5 text-right">Subtotal</th>
                      <th className="pb-2.5 text-right">Tax</th>
                      <th className="pb-2.5 text-right">Total Value</th>
                      <th className="pb-2.5 text-right">Avg Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {currencyList.map((c) => (
                      <tr key={c.currency}>
                        <td className="py-2.5 font-bold text-slate-800">
                          {c.currency}
                        </td>
                        <td className="py-2.5 text-right text-slate-600">
                          {c.invoiceCount}
                        </td>
                        <td className="py-2.5 text-right text-slate-700">
                          {formatMoney(c.totalSubtotal, c.currency)}
                        </td>
                        <td className="py-2.5 text-right text-slate-700">
                          {formatMoney(c.totalTax, c.currency)}
                        </td>
                        <td className="py-2.5 text-right font-bold text-slate-900">
                          {formatMoney(c.totalInvoiceValue, c.currency)}
                        </td>
                        <td className="py-2.5 text-right text-slate-700">
                          {formatMoney(c.averageInvoiceValue, c.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── TAB: TRENDS ─────────────────────── */}
      {activeTab === "trends" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ChartCard
            title="Document Upload Trend"
            subtitle="Number of documents uploaded over time."
            legend={<LegendDot color="#6d28d9" label="Documents" />}
          >
            <DocumentUploadChart data={docChartData} />
          </ChartCard>

          <ChartCard
            title="Processing Trend"
            subtitle="Document processing steps by status over time."
            legend={
              <>
                <LegendDot color="#7c3aed" label="Completed" />
                <LegendDot color="#ef4444" label="Failed" />
              </>
            }
          >
            <ProcessingBarChart data={procChartData} />
          </ChartCard>

          <ChartCard
            title="Review Decision Trend"
            subtitle="Review outcomes over time."
            legend={
              <>
                <LegendDot color="#22c55e" label="Approved" />
                <LegendDot color="#ef4444" label="Rejected" />
                <LegendDot color="#eab308" label="Correction" />
              </>
            }
          >
            <ReviewDecisionChart data={reviewChartData} />
          </ChartCard>

          <ChartCard
            title="Invoice Spending Trend"
            subtitle="Total invoice value by currency."
            legend={
              <>
                {spendChartData.currencies.map((c, i) => (
                  <LegendDot
                    key={c}
                    color={i === 0 ? "#6d28d9" : "#c4b5fd"}
                    label={c}
                  />
                ))}
              </>
            }
          >
            <InvoiceSpendingChart
              data={spendChartData.data}
              currencies={spendChartData.currencies}
            />
          </ChartCard>
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════
   CHART & UI SUB-COMPONENTS
   ══════════════════════════════════════════════ */

function TabButton({
  active,
  onClick,
  label,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold transition-all ${
        active
          ? "bg-[#6d28d9] text-white shadow-xs"
          : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
      }`}
    >
      {icon}
      <span className="truncate">{label}</span>
    </button>
  );
}

function KpiCard({
  icon,
  iconBg,
  iconColor,
  label,
  value,
  subtext,
  trend,
}: {
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  label: string;
  value: string;
  subtext: string;
  trend: "up" | "down";
}) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs flex items-start gap-3">
      <div
        className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${iconBg} ${iconColor}`}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold text-slate-600 truncate">
          {label}
        </p>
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

function ChartCard({
  title,
  subtitle,
  icon,
  legend,
  children,
}: {
  title: string;
  subtitle: string;
  icon?: React.ReactNode;
  legend?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div className="flex items-start gap-2.5">
          {icon && (
            <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-purple-50 text-purple-600 mt-0.5">
              {icon}
            </div>
          )}
          <div>
            <h3 className="text-base font-bold text-slate-900 tracking-tight">
              {title}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          </div>
        </div>
        {legend && <div className="flex items-center gap-3.5 pt-1">{legend}</div>}
      </div>
      {children}
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <div
        className="h-2.5 w-2.5 rounded-full"
        style={{ backgroundColor: color }}
      />
      <span className="text-xs font-medium text-slate-600">{label}</span>
    </div>
  );
}

function EmptyChartPlaceholder() {
  return (
    <div className="flex h-[215px] items-center justify-center text-xs font-medium text-slate-400">
      No data available for the selected date range.
    </div>
  );
}

function DocumentUploadChart({
  data,
}: {
  data: Array<{ name: string; Documents: number }>;
}) {
  if (data.length === 0) return <EmptyChartPlaceholder />;
  return (
    <ResponsiveContainer width="100%" height={215}>
      <AreaChart data={data} margin={{ top: 10, right: 10, left: -14, bottom: 0 }}>
        <defs>
          <linearGradient id="docGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.22} />
            <stop offset="95%" stopColor="#7c3aed" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 11, fill: "#64748b" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 11, fill: "#64748b" }}
          axisLine={false}
          tickLine={false}
          allowDecimals={false}
        />
        <Tooltip
          contentStyle={{
            borderRadius: 12,
            border: "1px solid #e2e8f0",
            fontSize: 12,
          }}
        />
        <Area
          type="monotone"
          dataKey="Documents"
          stroke="#6d28d9"
          strokeWidth={2.2}
          fill="url(#docGrad)"
          dot={{ r: 3.5, fill: "#fff", stroke: "#6d28d9", strokeWidth: 2 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function ProcessingBarChart({
  data,
}: {
  data: Array<{ name: string; Completed: number; Failed: number }>;
}) {
  if (data.length === 0) return <EmptyChartPlaceholder />;
  return (
    <ResponsiveContainer width="100%" height={215}>
      <BarChart data={data} margin={{ top: 10, right: 10, left: -14, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 11, fill: "#64748b" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 11, fill: "#64748b" }}
          axisLine={false}
          tickLine={false}
          allowDecimals={false}
        />
        <Tooltip
          contentStyle={{
            borderRadius: 12,
            border: "1px solid #e2e8f0",
            fontSize: 12,
          }}
        />
        <Bar dataKey="Completed" fill="#7c3aed" radius={[4, 4, 0, 0]} barSize={18} />
        <Bar dataKey="Failed" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={18} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function ReviewDecisionChart({
  data,
}: {
  data: Array<{
    name: string;
    Approved: number;
    Rejected: number;
    Correction: number;
  }>;
}) {
  if (data.length === 0) return <EmptyChartPlaceholder />;
  return (
    <ResponsiveContainer width="100%" height={215}>
      <BarChart data={data} margin={{ top: 10, right: 10, left: -14, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 11, fill: "#64748b" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 11, fill: "#64748b" }}
          axisLine={false}
          tickLine={false}
          allowDecimals={false}
        />
        <Tooltip
          contentStyle={{
            borderRadius: 12,
            border: "1px solid #e2e8f0",
            fontSize: 12,
          }}
        />
        <Bar dataKey="Approved" fill="#22c55e" radius={[3, 3, 0, 0]} barSize={12} />
        <Bar dataKey="Rejected" fill="#ef4444" radius={[3, 3, 0, 0]} barSize={12} />
        <Bar dataKey="Correction" fill="#eab308" radius={[3, 3, 0, 0]} barSize={12} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function InvoiceSpendingChart({
  data,
  currencies,
}: {
  data: Array<Record<string, number> & { name: string }>;
  currencies: string[];
}) {
  if (data.length === 0) return <EmptyChartPlaceholder />;
  return (
    <ResponsiveContainer width="100%" height={215}>
      <AreaChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
        <defs>
          <linearGradient id="spendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.22} />
            <stop offset="95%" stopColor="#7c3aed" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 11, fill: "#64748b" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tickFormatter={formatAxisValue}
          tick={{ fontSize: 11, fill: "#64748b" }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          contentStyle={{
            borderRadius: 12,
            border: "1px solid #e2e8f0",
            fontSize: 12,
          }}
          formatter={(value, name) =>
            formatMoney(Number(value), String(name || "INR"))
          }
        />
        {currencies.map((c, i) => (
          <Area
            key={c}
            type="monotone"
            dataKey={c}
            stroke={i === 0 ? "#6d28d9" : "#a78bfa"}
            strokeWidth={2.2}
            fill={i === 0 ? "url(#spendGrad)" : "transparent"}
            dot={{
              r: 3.5,
              fill: "#fff",
              stroke: i === 0 ? "#6d28d9" : "#a78bfa",
              strokeWidth: 2,
            }}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}
