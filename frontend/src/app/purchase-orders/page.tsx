"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import BannerAlert from "@/src/components/ui/BannerAlert";
import PurchaseOrderList from "@/src/components/purchase-orders/PurchaseOrderList";
import CreatePurchaseOrderModal from "@/src/components/purchase-orders/CreatePurchaseOrderModal";
import { getPurchaseOrders } from "@/src/lib/api/purchase-orders";
import type { PurchaseOrder } from "@/src/types/purchase-order";

export default function PurchaseOrdersPage() {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getPurchaseOrders();
      setOrders(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load purchase orders."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.poNumber.toLowerCase().includes(q) ||
        o.supplierName.toLowerCase().includes(q) ||
        o.buyerName.toLowerCase().includes(q)
    );
  }, [orders, search]);

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Purchase Orders
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage reference purchase orders used for automated invoice
            matching.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="rounded-xl bg-[#6d28d9] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-[#5b21b6] transition-colors"
        >
          + Create Purchase Order
        </button>
      </div>

      {error && <BannerAlert type="error" text={error} />}

      <PurchaseOrderList
        orders={filteredOrders}
        loading={loading}
        search={search}
        onSearchChange={setSearch}
        onRefresh={() => void loadOrders()}
      />

      <CreatePurchaseOrderModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={() => void loadOrders()}
      />
    </div>
  );
}
