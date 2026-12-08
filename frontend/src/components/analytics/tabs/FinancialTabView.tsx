"use client";

import { formatMoney } from "@/src/lib/format";
import { KpiCard } from "../AnalyticsKpiGrid";
import { ChartCard, LegendDot } from "../charts/ChartPrimitives";
import InvoiceSpendingChart from "../charts/InvoiceSpendingChart";
import type { FinancialAnalytics, OverviewFinancial } from "@/src/types/analytics";

export default function FinancialTabView({
  financial,
  financialOverview,
  spendChartData,
}: {
  financial: FinancialAnalytics;
  financialOverview: OverviewFinancial;
  spendChartData: {
    data: Array<Record<string, number> & { name: string }>;
    currencies: string[];
  };
}) {
  const currencyList = financial.currencySummary;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <KpiCard
          icon={<span className="font-bold text-sm">₹</span>}
          iconBg="bg-amber-50"
          iconColor="text-amber-600"
          label="Total Invoice Value"
          value={formatMoney(financialOverview.totalInvoiceValue, "INR", 0)}
          subtext={`${financial.summary.totalInvoices} invoices`}
          trend="up"
        />
        <KpiCard
          icon={<span className="font-bold text-sm">μ</span>}
          iconBg="bg-indigo-50"
          iconColor="text-indigo-600"
          label="Average Invoice Value"
          value={formatMoney(financialOverview.averageInvoiceValue, "INR", 0)}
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
                      {formatMoney(c.totalSubtotal, c.currency, 0)}
                    </td>
                    <td className="py-2.5 text-right text-slate-700">
                      {formatMoney(c.totalTax, c.currency, 0)}
                    </td>
                    <td className="py-2.5 text-right font-bold text-slate-900">
                      {formatMoney(c.totalInvoiceValue, c.currency, 0)}
                    </td>
                    <td className="py-2.5 text-right text-slate-700">
                      {formatMoney(c.averageInvoiceValue, c.currency, 0)}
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
