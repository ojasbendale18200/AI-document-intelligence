"use client";

import { useMemo } from "react";
import type { ReviewAnalytics } from "@/src/types/analytics";

export default function ReviewInsightsCard({
  reviews,
}: {
  reviews: ReviewAnalytics;
}) {
  const topReasonInfo = useMemo(() => {
    const sorted = [...reviews.reasonDistribution].sort(
      (a, b) => b.count - a.count
    );
    const total = sorted.reduce((sum, r) => sum + r.count, 0);
    const top = sorted[0];
    const pct =
      top && total > 0 ? ((top.count / total) * 100).toFixed(1) : "0.0";
    return { reasonCode: top?.reasonCode ?? "N/A", pct };
  }, [reviews.reasonDistribution]);

  return (
    <div className="rounded-2xl border border-purple-100 bg-gradient-to-br from-[#f5f3ff] via-[#faf8ff] to-white p-5 shadow-xs h-full">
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
            Review approval rate is{" "}
            <strong>{reviews.summary.approvalRate}%</strong> (
            {reviews.summary.approved} approved of {reviews.summary.resolved}{" "}
            resolved).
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
            <strong>{reviews.summary.averageResolutionTimeHours} hrs</strong>.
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
            <strong>{topReasonInfo.reasonCode}</strong> ({topReasonInfo.pct}%).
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
            <strong>{reviews.summary.resolved.toLocaleString()}</strong> (
            {reviews.summary.pending} pending).
          </span>
        </li>
      </ul>
    </div>
  );
}
