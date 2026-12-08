"use client";

import { useMemo } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import type { OverviewDocuments } from "@/src/types/analytics";

export default function StatusDistributionCard({
  documents,
}: {
  documents: OverviewDocuments;
}) {
  const statusDistribution = useMemo(() => {
    const completedCount =
      documents.completed +
      documents.approved +
      (documents.poMatched ?? 0) +
      (documents.validationPassed ?? 0);
    const processingCount =
      documents.processing +
      (documents.textExtracted ?? 0) +
      (documents.aiExtracted ?? 0);
    const reviewReqCount =
      documents.reviewRequired + (documents.correctionRequired ?? 0);
    const uploadedCount = documents.uploaded;
    const failedCount = documents.failed + documents.rejected;

    const accounted =
      completedCount +
      processingCount +
      reviewReqCount +
      uploadedCount +
      failedCount;
    const otherCount = Math.max(0, documents.total - accounted);
    const total = accounted + otherCount;

    const items = [
      {
        name: "Completed / Approved",
        value: completedCount,
        color: "#22c55e",
        pct: total > 0 ? ((completedCount / total) * 100).toFixed(1) : "0.0",
      },
      {
        name: "Processing / Extracted",
        value: processingCount,
        color: "#3b82f6",
        pct: total > 0 ? ((processingCount / total) * 100).toFixed(1) : "0.0",
      },
      {
        name: "Review / Correction",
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
        name: "Failed / Rejected",
        value: failedCount,
        color: "#ef4444",
        pct: total > 0 ? ((failedCount / total) * 100).toFixed(1) : "0.0",
      },
      ...(otherCount > 0
        ? [
            {
              name: "Other",
              value: otherCount,
              color: "#94a3b8",
              pct: total > 0 ? ((otherCount / total) * 100).toFixed(1) : "0.0",
            },
          ]
        : []),
    ];

    const nonZero = items.filter((i) => i.value > 0);
    return {
      items,
      pieData:
        nonZero.length > 0
          ? nonZero
          : [{ name: "No Data", value: 1, color: "#e2e8f0", pct: "0.0" }],
      total: documents.total,
    };
  }, [documents]);

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs flex flex-col justify-between h-full">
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
                <span className="font-bold text-slate-900">{item.pct}%</span>
                <span className="text-slate-400">({item.value})</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
