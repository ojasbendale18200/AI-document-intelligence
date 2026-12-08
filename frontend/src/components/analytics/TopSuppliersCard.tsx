"use client";

import { formatMoney } from "@/src/lib/format";
import type { SupplierSpending } from "@/src/types/analytics";

export default function TopSuppliersCard({
  suppliers,
}: {
  suppliers: SupplierSpending[];
}) {
  const topSuppliers = suppliers.slice(0, 5);
  const maxVal =
    topSuppliers.length > 0 ? topSuppliers[0].totalInvoiceValue || 1 : 1;

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs h-full">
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
            const pct = Math.max(8, (s.totalInvoiceValue / maxVal) * 100);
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
                  {formatMoney(s.totalInvoiceValue, s.currency, 0)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
