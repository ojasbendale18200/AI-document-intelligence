"use client";

import { formatMoney } from "@/src/lib/format";
import type { DocumentInvoice } from "@/src/types/document";

interface DocumentInvoiceTabProps {
  invoice: DocumentInvoice | null;
}

export default function DocumentInvoiceTab({
  invoice,
}: DocumentInvoiceTabProps) {
  if (!invoice) {
    return (
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
        <div className="py-10 text-center text-sm text-slate-500">
          No invoice data extracted yet. Run{" "}
          <strong>PDF Text Extraction</strong> and{" "}
          <strong>AI Invoice Extraction</strong> (or{" "}
          <strong>Run Full Pipeline</strong>) above.
        </div>
      </div>
    );
  }

  const lineItems = Array.isArray(invoice.lineItems) ? invoice.lineItems : [];
  const validationIssues = Array.isArray(invoice.validationIssues)
    ? invoice.validationIssues
    : [];

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
        <InfoField label="Invoice Number" value={invoice.invoiceNumber} />
        <InfoField label="Invoice Date" value={invoice.invoiceDate} />
        <InfoField label="PO Number" value={invoice.purchaseOrderNumber} />
        <InfoField label="Supplier" value={invoice.supplierName} />
        <InfoField label="Supplier Tax ID" value={invoice.supplierTaxId} />
        <InfoField label="Currency" value={invoice.currency} />
        <InfoField
          label="Subtotal"
          value={formatMoney(invoice.subtotal, invoice.currency)}
        />
        <InfoField
          label="Tax Amount"
          value={formatMoney(invoice.taxAmount, invoice.currency)}
        />
        <InfoField
          label="Total Amount"
          value={formatMoney(invoice.totalAmount, invoice.currency)}
        />
      </div>

      <div>
        <h3 className="text-sm font-bold text-slate-900 mb-2">
          Line Items ({lineItems.length})
        </h3>
        {lineItems.length === 0 ? (
          <p className="text-xs text-slate-400">No line items extracted.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-left font-semibold text-slate-500">
                  <th className="pb-2">#</th>
                  <th className="pb-2">Description</th>
                  <th className="pb-2 text-right">Qty</th>
                  <th className="pb-2 text-right">Unit Price</th>
                  <th className="pb-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lineItems.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-2 text-slate-400">{idx + 1}</td>
                    <td className="py-2 font-medium text-slate-800">
                      {item.description}
                    </td>
                    <td className="py-2 text-right text-slate-700">
                      {item.quantity}
                    </td>
                    <td className="py-2 text-right text-slate-700">
                      {formatMoney(item.unitPrice, invoice.currency)}
                    </td>
                    <td className="py-2 text-right font-bold text-slate-900">
                      {formatMoney(item.amount, invoice.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {validationIssues.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50/70 p-4 space-y-1.5">
          <h4 className="text-xs font-bold text-red-800">
            Validation Issues ({validationIssues.length})
          </h4>
          {validationIssues.map((issue, idx) => (
            <p key={idx} className="text-xs text-red-700">
              • <strong>{issue.code}:</strong> {issue.message}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

function InfoField({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
      <p className="text-[11px] font-semibold text-slate-500">{label}</p>
      <p className="text-xs font-bold text-slate-900 mt-0.5 truncate">
        {value || "—"}
      </p>
    </div>
  );
}
