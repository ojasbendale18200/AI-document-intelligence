"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import BannerAlert from "@/src/components/ui/BannerAlert";
import AnalyticsFiltersBar from "@/src/components/analytics/AnalyticsFiltersBar";
import AnalyticsTabs, {
  type AnalyticsTab,
} from "@/src/components/analytics/AnalyticsTabs";
import AnalyticsKpiGrid from "@/src/components/analytics/AnalyticsKpiGrid";
import StatusDistributionCard from "@/src/components/analytics/StatusDistributionCard";
import FinancialSummaryCard from "@/src/components/analytics/FinancialSummaryCard";
import TopSuppliersCard from "@/src/components/analytics/TopSuppliersCard";
import ReviewInsightsCard from "@/src/components/analytics/ReviewInsightsCard";
import { ChartCard, LegendDot } from "@/src/components/analytics/charts/ChartPrimitives";
import DocumentUploadChart from "@/src/components/analytics/charts/DocumentUploadChart";
import ReviewDecisionChart from "@/src/components/analytics/charts/ReviewDecisionChart";
import InvoiceSpendingChart from "@/src/components/analytics/charts/InvoiceSpendingChart";
import ProcessingTabView from "@/src/components/analytics/tabs/ProcessingTabView";
import ReviewsTabView from "@/src/components/analytics/tabs/ReviewsTabView";
import FinancialTabView from "@/src/components/analytics/tabs/FinancialTabView";
import TrendsTabView from "@/src/components/analytics/tabs/TrendsTabView";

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
  financial: { invoiceCount: 0, totalInvoiceValue: 0, averageInvoiceValue: 0 },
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

export default function AnalyticsDashboard() {
  const [activeTab, setActiveTab] = useState<AnalyticsTab>("overview");
  const [groupBy, setGroupBy] = useState<GroupBy>("month");
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 3);
    d.setDate(1);
    return toLocalDateInputValue(d);
  });
  const [endDate, setEndDate] = useState(() => toLocalDateInputValue(new Date()));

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

  const ov = overview ?? EMPTY_OVERVIEW;
  const pr = processing ?? EMPTY_PROCESSING;
  const fi = financial ?? EMPTY_FINANCIAL;
  const rv = reviewAnalytics ?? EMPTY_REVIEW;
  const tr = trends ?? EMPTY_TRENDS;

  const docChartData = useMemo(
    () =>
      tr.documents.map((d) => ({
        name: formatPeriodLabel(d.period, tr.groupBy),
        Documents: d.count,
      })),
    [tr]
  );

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

  return (
    <div className="space-y-4 pb-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Analytics Dashboard
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Real-time insights into document processing, reviews, and financial
          performance.
        </p>
      </div>

      <AnalyticsFiltersBar
        startDate={startDate}
        endDate={endDate}
        groupBy={groupBy}
        loading={loading}
        onStartDateChange={setStartDate}
        onEndDateChange={setEndDate}
        onGroupByChange={setGroupBy}
        onExport={handleExport}
        onRefresh={() => void fetchAll()}
      />

      <AnalyticsTabs activeTab={activeTab} onChange={setActiveTab} />

      {error && <BannerAlert type="error" text={error} />}

      {activeTab === "overview" && (
        <>
          <AnalyticsKpiGrid
            overview={ov}
            processing={pr}
            reviews={rv}
            currencySummary={fi.currencySummary}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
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
                  Total: {ov.documents.total.toLocaleString()}
                </span>
              </div>

              <DocumentUploadChart data={docChartData} />
            </div>

            <div className="lg:col-span-5">
              <StatusDistributionCard documents={ov.documents} />
            </div>
          </div>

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

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-3">
              <FinancialSummaryCard
                currencySummary={fi.currencySummary}
                financialOverview={ov.financial}
              />
            </div>
            <div className="lg:col-span-5">
              <TopSuppliersCard suppliers={fi.topSuppliers} />
            </div>
            <div className="lg:col-span-4">
              <ReviewInsightsCard reviews={rv} />
            </div>
          </div>
        </>
      )}

      {activeTab === "processing" && (
        <ProcessingTabView processing={pr} procChartData={procChartData} />
      )}

      {activeTab === "reviews" && (
        <ReviewsTabView reviews={rv} reviewChartData={reviewChartData} />
      )}

      {activeTab === "financial" && (
        <FinancialTabView
          financial={fi}
          financialOverview={ov.financial}
          spendChartData={spendChartData}
        />
      )}

      {activeTab === "trends" && (
        <TrendsTabView
          docChartData={docChartData}
          procChartData={procChartData}
          reviewChartData={reviewChartData}
          spendChartData={spendChartData}
        />
      )}
    </div>
  );
}
