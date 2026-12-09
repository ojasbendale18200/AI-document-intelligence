"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/src/context/AuthContext";
import BannerAlert from "@/src/components/ui/BannerAlert";
import ConfirmModal from "@/src/components/ui/ConfirmModal";
import PurchaseOrderList from "@/src/components/purchase-orders/PurchaseOrderList";
import CreatePurchaseOrderModal from "@/src/components/purchase-orders/CreatePurchaseOrderModal";
import {
  deletePurchaseOrder,
  getPurchaseOrders,
} from "@/src/lib/api/purchase-orders";
import type { PurchaseOrder } from "@/src/types/purchase-order";

export default function PurchaseOrdersPage() {
  const { hasPermission } = useAuth();
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PurchaseOrder | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getPurchaseOrders();
      setOrders(data);
    } catch (err) {
      setBanner({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to load purchase orders.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  async function confirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    try {
      setDeleting(true);
      setBanner(null);
      await deletePurchaseOrder(target.id);
      setDeleteTarget(null);
      setBanner({
        type: "success",
        text: `Purchase order "${target.poNumber}" deleted successfully.`,
      });
      await loadOrders();
    } catch (err) {
      setBanner({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to delete purchase order.",
      });
    } finally {
      setDeleting(false);
    }
  }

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

        {hasPermission("PO_CREATE") && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="rounded-xl bg-[#6d28d9] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-[#5b21b6] transition-colors"
          >
            + Create Purchase Order
          </button>
        )}
      </div>

      {banner && <BannerAlert type={banner.type} text={banner.text} />}

      <PurchaseOrderList
        orders={filteredOrders}
        loading={loading}
        search={search}
        canDelete={hasPermission("PO_DELETE")}
        onSearchChange={setSearch}
        onRefresh={() => void loadOrders()}
        onRequestDelete={setDeleteTarget}
      />

      <CreatePurchaseOrderModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={() => void loadOrders()}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Purchase Order?"
        confirmLabel="Confirm Delete"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
        description={
          deleteTarget && (
            <>
              Are you sure you want to delete purchase order{" "}
              <strong className="text-slate-900">{deleteTarget.poNumber}</strong>
              ?
              {(deleteTarget._count?.matches ?? 0) > 0 && (
                <>
                  {" "}
                  This will also unlink{" "}
                  <strong className="text-slate-900">
                    {deleteTarget._count?.matches}
                  </strong>{" "}
                  matched invoice comparison record(s).
                </>
              )}
            </>
          )
        }
      />
    </div>
  );
}
