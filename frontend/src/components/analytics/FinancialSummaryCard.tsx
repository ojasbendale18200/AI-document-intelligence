"use client";

import { formatMoney } from "@/src/lib/format";
import type { CurrencySummary, OverviewFinancial } from "@/src/types/analytics";

export default function FinancialSummaryCard({
  currencySummary,
  financialOverview,
}: {
  currencySummary: CurrencySummary[];
  financialOverview: OverviewFinancial;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs flex flex-col justify-between h-full">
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

        {currencySummary.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">
            No invoice currency data in this period.
          </p>
        ) : (
          <div className="space-y-2.5">
            {currencySummary.map((curr) => (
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
                    {formatMoney(curr.totalInvoiceValue, curr.currency, 0)}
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
            {financialOverview.invoiceCount.toLocaleString()}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-slate-500">
            Avg. Invoice Value
          </p>
          <p className="text-base font-bold text-slate-900 mt-0.5">
            {formatMoney(financialOverview.averageInvoiceValue, "INR", 0)}
          </p>
        </div>
      </div>
    </div>
  );
}
