"use client";

import { useMemo, useState } from "react";
import { createPurchaseOrder } from "@/src/lib/api/purchase-orders";
import { formatMoney } from "@/src/lib/format";

interface DraftLineItem {
  description: string;
  quantity: number;
  unitPrice: number;
}

interface CreatePurchaseOrderModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export default function CreatePurchaseOrderModal({
  open,
  onClose,
  onCreated,
}: CreatePurchaseOrderModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [poNumber, setPoNumber] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [supplierTaxId, setSupplierTaxId] = useState("");
  const [buyerName, setBuyerName] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [orderDate, setOrderDate] = useState("");
  const [expectedTotal, setExpectedTotal] = useState("");
  const [lineItems, setLineItems] = useState<DraftLineItem[]>([
    { description: "", quantity: 1, unitPrice: 0 },
  ]);

  const lineItemsSubtotal = useMemo(
    () =>
      lineItems.reduce(
        (sum, item) => sum + Number(item.quantity) * Number(item.unitPrice),
        0
      ),
    [lineItems]
  );

  if (!open) return null;

  function resetForm() {
    setPoNumber("");
    setSupplierName("");
    setSupplierTaxId("");
    setBuyerName("");
    setCurrency("INR");
    setOrderDate("");
    setExpectedTotal("");
    setLineItems([{ description: "", quantity: 1, unitPrice: 0 }]);
    setFormError(null);
  }

  function updateLineItem(
    idx: number,
    field: keyof DraftLineItem,
    value: string | number
  ) {
    setLineItems((prev) =>
      prev.map((item, i) =>
        i === idx
          ? {
              ...item,
              [field]: field === "description" ? String(value) : Number(value),
            }
          : item
      )
    );
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const parsedTotal =
      expectedTotal.trim() !== "" ? Number(expectedTotal) : lineItemsSubtotal;

    if (!poNumber.trim() || !supplierName.trim() || !buyerName.trim()) {
      setFormError("PO Number, Supplier Name, and Buyer Name are required.");
      return;
    }

    if (
      lineItems.some((item) => !item.description.trim() || item.quantity <= 0)
    ) {
      setFormError("Every line item needs a description and positive quantity.");
      return;
    }

    if (parsedTotal <= 0) {
      setFormError("Expected total must be greater than 0.");
      return;
    }

    try {
      setSubmitting(true);
      await createPurchaseOrder({
        poNumber: poNumber.trim(),
        supplierName: supplierName.trim(),
        supplierTaxId: supplierTaxId.trim() || null,
        buyerName: buyerName.trim(),
        currency: currency.trim().toUpperCase(),
        orderDate: orderDate ? new Date(orderDate).toISOString() : null,
        expectedTotal: parsedTotal,
        lineItems: lineItems.map((item) => ({
          description: item.description.trim(),
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          expectedAmount: Number((item.quantity * item.unitPrice).toFixed(2)),
        })),
      });
      resetForm();
      onCreated();
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to create purchase order."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 overflow-y-auto">
      <form
        onSubmit={(e) => void handleCreateSubmit(e)}
        className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl space-y-4 my-8"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900">
            Create Purchase Order
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-sm font-semibold text-slate-400 hover:text-slate-700"
          >
            ✕
          </button>
        </div>

        {formError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {formError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              PO Number *
            </label>
            <input
              type="text"
              required
              value={poNumber}
              onChange={(e) => setPoNumber(e.target.value)}
              placeholder="PO-NS-2401"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Supplier Name *
            </label>
            <input
              type="text"
              required
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
              placeholder="BluePeak Office Supplies Pvt. Ltd."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Buyer Name *
            </label>
            <input
              type="text"
              required
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              placeholder="Northstar Analytics Pvt. Ltd."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Supplier Tax ID (GSTIN)
            </label>
            <input
              type="text"
              value={supplierTaxId}
              onChange={(e) => setSupplierTaxId(e.target.value)}
              placeholder="27TESTX1234A1Z5"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Currency *
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="INR">INR</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="GBP">GBP</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Order Date
            </label>
            <input
              type="date"
              value={orderDate}
              onChange={(e) => setOrderDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-2 pt-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-800">
              Line Items *
            </label>
            <button
              type="button"
              onClick={() =>
                setLineItems((prev) => [
                  ...prev,
                  { description: "", quantity: 1, unitPrice: 0 },
                ])
              }
              className="text-xs font-semibold text-[#6d28d9] hover:underline"
            >
              + Add Item
            </button>
          </div>

          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            {lineItems.map((item, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 items-center gap-2 text-xs"
              >
                <input
                  type="text"
                  required
                  placeholder="Description"
                  value={item.description}
                  onChange={(e) =>
                    updateLineItem(idx, "description", e.target.value)
                  }
                  className="col-span-5 rounded-lg border border-slate-200 px-2.5 py-1.5"
                />
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  placeholder="Qty"
                  value={item.quantity}
                  onChange={(e) =>
                    updateLineItem(idx, "quantity", e.target.value)
                  }
                  className="col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5"
                />
                <input
                  type="number"
                  min="0"
                  step="any"
                  required
                  placeholder="Price"
                  value={item.unitPrice}
                  onChange={(e) =>
                    updateLineItem(idx, "unitPrice", e.target.value)
                  }
                  className="col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5"
                />
                <span className="col-span-2 text-right font-semibold text-slate-700">
                  {formatMoney(item.quantity * item.unitPrice, currency)}
                </span>
                <button
                  type="button"
                  disabled={lineItems.length === 1}
                  onClick={() =>
                    setLineItems((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="col-span-1 text-center text-red-500 disabled:opacity-30"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="text-xs text-slate-600">
            Line-item subtotal:{" "}
            <strong className="text-slate-900">
              {formatMoney(lineItemsSubtotal, currency)}
            </strong>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <label className="font-semibold text-slate-700">
              Expected Total (incl. tax):
            </label>
            <input
              type="number"
              step="0.01"
              value={expectedTotal}
              onChange={(e) => setExpectedTotal(e.target.value)}
              placeholder={String(lineItemsSubtotal)}
              className="w-32 rounded-xl border border-slate-200 px-3 py-1.5 text-sm font-semibold"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-[#6d28d9] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#5b21b6] disabled:opacity-50"
          >
            {submitting ? "Creating..." : "Create Purchase Order"}
          </button>
        </div>
      </form>
    </div>
  );
}
