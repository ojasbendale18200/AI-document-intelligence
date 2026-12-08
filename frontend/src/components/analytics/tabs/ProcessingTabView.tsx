"use client";

import { KpiCard } from "../AnalyticsKpiGrid";
import { ChartCard, LegendDot } from "../charts/ChartPrimitives";
import ProcessingBarChart from "../charts/ProcessingBarChart";
import type { ProcessingAnalytics } from "@/src/types/analytics";

export default function ProcessingTabView({
  processing,
  procChartData,
}: {
  processing: ProcessingAnalytics;
  procChartData: Array<{ name: string; Completed: number; Failed: number }>;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard
          icon={<span className="font-bold text-sm">#</span>}
          iconBg="bg-indigo-50"
          iconColor="text-indigo-600"
          label="Total Steps"
          value={processing.summary.totalSteps.toLocaleString()}
          subtext={`${processing.summary.completed} completed`}
          trend="up"
        />
        <KpiCard
          icon={<span className="font-bold text-sm">%</span>}
          iconBg="bg-emerald-50"
          iconColor="text-emerald-600"
          label="Step Success Rate"
          value={`${processing.summary.successRate}%`}
          subtext={`${processing.summary.failed} failed`}
          trend="up"
        />
        <KpiCard
          icon={<span className="font-bold text-sm">⏱</span>}
          iconBg="bg-purple-50"
          iconColor="text-purple-600"
          label="Avg Step Duration"
          value={`${(processing.summary.averageDurationMs / 1000).toFixed(2)} s`}
          subtext="Across all nodes"
          trend="down"
        />
        <KpiCard
          icon={<span className="font-bold text-sm">⏭</span>}
          iconBg="bg-amber-50"
          iconColor="text-amber-600"
          label="Skipped Steps"
          value={processing.summary.skipped.toLocaleString()}
          subtext={`${processing.summary.processing} in progress`}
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
        {processing.stepPerformance.length === 0 ? (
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
                {processing.stepPerformance.map((s) => (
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
  );
}
