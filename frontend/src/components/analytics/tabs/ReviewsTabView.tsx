"use client";

import { KpiCard } from "../AnalyticsKpiGrid";
import { ChartCard, LegendDot } from "../charts/ChartPrimitives";
import ReviewDecisionChart from "../charts/ReviewDecisionChart";
import type { ReviewAnalytics } from "@/src/types/analytics";

export default function ReviewsTabView({
  reviews,
  reviewChartData,
}: {
  reviews: ReviewAnalytics;
  reviewChartData: Array<{
    name: string;
    Approved: number;
    Rejected: number;
    Correction: number;
  }>;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard
          icon={<span className="font-bold text-sm">✓</span>}
          iconBg="bg-blue-50"
          iconColor="text-blue-600"
          label="Total Reviews"
          value={reviews.summary.totalReviews.toLocaleString()}
          subtext={`${reviews.summary.pending} pending`}
          trend="up"
        />
        <KpiCard
          icon={<span className="font-bold text-sm">%</span>}
          iconBg="bg-emerald-50"
          iconColor="text-emerald-600"
          label="Approval Rate"
          value={`${reviews.summary.approvalRate}%`}
          subtext={`${reviews.summary.approved} / ${reviews.summary.resolved} resolved`}
          trend="up"
        />
        <KpiCard
          icon={<span className="font-bold text-sm">✕</span>}
          iconBg="bg-red-50"
          iconColor="text-red-500"
          label="Rejected / Correction"
          value={`${reviews.summary.rejected + reviews.summary.correctionRequested}`}
          subtext={`${reviews.summary.rejected} rejected, ${reviews.summary.correctionRequested} corrections`}
          trend="down"
        />
        <KpiCard
          icon={<span className="font-bold text-sm">⏱</span>}
          iconBg="bg-purple-50"
          iconColor="text-purple-600"
          label="Avg Resolution Time"
          value={`${reviews.summary.averageResolutionTimeHours} hrs`}
          subtext={`${reviews.summary.resolved} resolved`}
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
          {reviews.reasonDistribution.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              No review reasons recorded in this period.
            </p>
          ) : (
            <div className="space-y-3">
              {reviews.reasonDistribution.map((r) => (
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
  );
}
