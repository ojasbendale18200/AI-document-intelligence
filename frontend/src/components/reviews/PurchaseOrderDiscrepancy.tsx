"use client";

import { formatMoney } from "@/src/lib/format";
import type {
  PurchaseOrderMatchData,
  PurchaseOrderMatchIssue,
} from "@/src/types/review";

interface PurchaseOrderDiscrepancyProps {
  poMatch: PurchaseOrderMatchData | null | undefined;
  poNumber: string | null | undefined;
  currency: string | null | undefined;
  reasonCode: string;
  reason: string;
  details: Record<string, unknown> | null;
}

const MONEY_FIELDS = new Set(["subtotal", "totalAmount", "unitPrice", "expectedAmount"]);

function formatIssueValue(
  issue: PurchaseOrderMatchIssue,
  val: string | number | null | undefined,
  currency: string | null | undefined,
  fallbackLabel: string
): string {
  if (val === null || val === undefined || val === "") {
    return fallbackLabel;
  }
  const num = Number(val);
  if (
    !isNaN(num) &&
    (MONEY_FIELDS.has(issue.field) ||
      issue.code.includes("AMOUNT") ||
      issue.code.includes("SUBTOTAL") ||
      issue.code.includes("PRICE"))
  ) {
    return formatMoney(num, currency);
  }
  return String(val);
}

function getFieldLabel(issue: PurchaseOrderMatchIssue): string {
  switch (issue.field) {
    case "subtotal":
      return "Subtotal";
    case "totalAmount":
      return "Invoice Total";
    case "supplierName":
      return "Supplier Name";
    case "supplierTaxId":
      return "Supplier Tax ID";
    case "currency":
      return "Currency";
    case "lineItems":
      return "Line Item";
    default:
      return issue.field || issue.code;
  }
}

export default function PurchaseOrderDiscrepancy({
  poMatch,
  poNumber,
  currency,
  reasonCode,
  reason,
  details,
}: PurchaseOrderDiscrepancyProps) {
  const detailsIssues = Array.isArray(details?.issues)
    ? (details.issues as PurchaseOrderMatchIssue[])
    : [];

  const issues: PurchaseOrderMatchIssue[] =
    Array.isArray(poMatch?.issues) && poMatch.issues.length > 0
      ? poMatch.issues
      : detailsIssues;

  const isPoReason =
    reasonCode === "PO_MATCHING" ||
    reasonCode === "PO_MATCH_FAILED" ||
    poMatch?.status === "MISMATCH";

  if (poMatch?.status === "MATCHED" && issues.length === 0) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">
            ✓
          </span>
          <div>
            <p className="text-xs font-bold text-emerald-800">
              Purchase Order Matched ({poMatch.purchaseOrder?.poNumber ?? poNumber})
            </p>
            <p className="text-[11px] text-emerald-700">
              Invoice supplier, currency, line items, and totals match the purchase order.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!isPoReason && issues.length === 0) {
    return null;
  }

  const refPoNumber = poMatch?.purchaseOrder?.poNumber ?? poNumber ?? "N/A";

  return (
    <div className="rounded-2xl border border-amber-200 bg-white shadow-xs overflow-hidden">
      {/* Banner Header */}
      <div className="flex items-start justify-between gap-3 bg-amber-50/80 border-b border-amber-200 px-5 py-4">
        <div className="flex items-start gap-3">
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700 mt-0.5">
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </div>

          <div>
            <h3 className="text-sm font-bold text-amber-900 tracking-tight">
              Purchase Order Discrepancy Detected ({refPoNumber})
            </h3>
            <p className="text-xs text-amber-800 mt-0.5 font-medium">
              {reason || "Purchase order matching found discrepancies."}
            </p>
          </div>
        </div>

        <span className="flex-shrink-0 rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
          {issues.length > 0 ? `${issues.length} Issue(s)` : "Review Required"}
        </span>
      </div>

      {/* Comparison Table: Previous/Invoice Value vs PO Expected Value */}
      {issues.length > 0 && (
        <div className="p-5">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-left font-semibold text-slate-600">
                  <th className="pb-2.5 pr-3">Field / Item</th>
                  <th className="pb-2.5 pr-3">Discrepancy</th>
                  <th className="pb-2.5 pr-3 text-right">
                    Invoice (Extracted)
                  </th>
                  <th className="pb-2.5 text-right">PO (Expected)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {issues.map((issue, idx) => (
                  <tr
                    key={`${issue.code}-${idx}`}
                    className={
                      issue.severity === "ERROR" ? "bg-red-50/40" : "bg-amber-50/30"
                    }
                  >
                    <td className="py-3 pr-3 font-semibold text-slate-800 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-block h-2 w-2 rounded-full ${
                            issue.severity === "ERROR"
                              ? "bg-red-500"
                              : "bg-amber-500"
                          }`}
                        />
                        {getFieldLabel(issue)}
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-slate-700">
                      <p className="font-medium text-slate-800">
                        {issue.message}
                      </p>
                      <span className="text-[10px] font-semibold text-slate-400">
                        {issue.code}
                      </span>
                    </td>
                    <td className="py-3 pr-3 text-right font-bold text-red-600 tabular-nums">
                      {formatIssueValue(issue, issue.actual, currency, "—")}
                    </td>
                    <td className="py-3 text-right font-bold text-emerald-700 tabular-nums">
                      {formatIssueValue(
                        issue,
                        issue.expected,
                        poMatch?.purchaseOrder?.currency ?? currency,
                        "Not on PO"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
