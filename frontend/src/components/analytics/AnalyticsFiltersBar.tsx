"use client";

import type { GroupBy } from "@/src/types/analytics";

interface AnalyticsFiltersBarProps {
  startDate: string;
  endDate: string;
  groupBy: GroupBy;
  loading: boolean;
  onStartDateChange: (val: string) => void;
  onEndDateChange: (val: string) => void;
  onGroupByChange: (val: GroupBy) => void;
  onExport: () => void;
  onRefresh: () => void;
}

export default function AnalyticsFiltersBar({
  startDate,
  endDate,
  groupBy,
  loading,
  onStartDateChange,
  onEndDateChange,
  onGroupByChange,
  onExport,
  onRefresh,
}: AnalyticsFiltersBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-4">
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
            onChange={(e) => onStartDateChange(e.target.value)}
            className="border-none bg-transparent text-sm text-slate-700 font-medium focus:outline-none w-[122px]"
          />
          <span className="text-slate-400">–</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => onEndDateChange(e.target.value)}
            className="border-none bg-transparent text-sm text-slate-700 font-medium focus:outline-none w-[122px]"
          />
        </div>

        <div className="flex items-center gap-2.5">
          <span className="text-sm font-medium text-slate-600">Group by</span>
          <div className="flex rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden divide-x divide-slate-200">
            {(["day", "week", "month"] as GroupBy[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => onGroupByChange(g)}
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

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onExport}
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
          onClick={onRefresh}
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
  );
}
