"use client";

import { useState } from "react";
import { formatMoney } from "@/src/lib/format";
import type { PurchaseOrder } from "@/src/types/purchase-order";

interface PurchaseOrderListProps {
  orders: PurchaseOrder[];
  loading: boolean;
  search: string;
  canDelete?: boolean;
  onSearchChange: (val: string) => void;
  onRefresh: () => void;
  onRequestDelete: (po: PurchaseOrder) => void;
}

export default function PurchaseOrderList({
  orders,
  loading,
  search,
  canDelete = true,
  onSearchChange,
  onRefresh,
  onRequestDelete,
}: PurchaseOrderListProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <h2 className="text-base font-bold text-slate-900">
          All Purchase Orders ({orders.length})
        </h2>

        <div className="flex items-center gap-2.5">
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search PO # or supplier..."
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs sm:text-sm text-slate-700 focus:border-indigo-500 focus:outline-none w-52"
          />
          <button
            type="button"
            onClick={onRefresh}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-slate-500">
          Loading purchase orders...
        </div>
      ) : orders.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-500">
          No purchase orders found. Create one to enable PO matching.
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((po) => {
            const isExpanded = expandedId === po.id;
            return (
              <div
                key={po.id}
                className="rounded-xl border border-slate-200 bg-slate-50/40 overflow-hidden"
              >
                <div
                  onClick={() => setExpandedId(isExpanded ? null : po.id)}
                  className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5 cursor-pointer hover:bg-slate-50 transition-colors"
                >
                  <div className="flex flex-wrap items-center gap-5">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {po.poNumber}
                      </p>
                      <p className="text-xs text-slate-500">
                        {po.supplierName}
                      </p>
                    </div>

                    <div className="hidden sm:block h-7 w-px bg-slate-200" />

                    <div className="text-xs">
                      <p className="text-slate-500">Buyer</p>
                      <p className="font-semibold text-slate-800">
                        {po.buyerName}
                      </p>
                    </div>

                    <div className="text-xs">
                      <p className="text-slate-500">Items</p>
                      <p className="font-semibold text-slate-800">
                        {po.lineItems.length} item(s)
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Expected Total</p>
                      <p className="text-sm font-bold text-slate-900">
                        {formatMoney(po.expectedTotal, po.currency)}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#6d28d9]">
                      {isExpanded ? "Hide" : "View Items"}
                    </span>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRequestDelete(po);
                        }}
                        className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-slate-200 bg-white px-4 py-3">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-left font-semibold text-slate-500">
                          <th className="pb-2">#</th>
                          <th className="pb-2">Description</th>
                          <th className="pb-2 text-right">Qty</th>
                          <th className="pb-2 text-right">Unit Price</th>
                          <th className="pb-2 text-right">Expected Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {po.lineItems.map((item, idx) => (
                          <tr key={item.id ?? idx}>
                            <td className="py-2 text-slate-400">{idx + 1}</td>
                            <td className="py-2 font-medium text-slate-800">
                              {item.description}
                            </td>
                            <td className="py-2 text-right text-slate-700">
                              {item.quantity}
                            </td>
                            <td className="py-2 text-right text-slate-700">
                              {formatMoney(item.unitPrice, po.currency)}
                            </td>
                            <td className="py-2 text-right font-bold text-slate-900">
                              {formatMoney(item.expectedAmount, po.currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
