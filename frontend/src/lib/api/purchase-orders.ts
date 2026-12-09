import { apiFetch } from "./client";
import type {
  CreatePurchaseOrderPayload,
  PurchaseOrder,
} from "@/src/types/purchase-order";

export async function getPurchaseOrders(): Promise<PurchaseOrder[]> {
  const res = await apiFetch("/api/purchase-orders", { cache: "no-store" });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Failed to fetch purchase orders");
  }
  return json.data ?? [];
}

export async function createPurchaseOrder(
  payload: CreatePurchaseOrderPayload
): Promise<PurchaseOrder> {
  const res = await apiFetch("/api/purchase-orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Failed to create purchase order");
  }
  return json.data;
}

export async function deletePurchaseOrder(id: string): Promise<void> {
  const res = await apiFetch(`/api/purchase-orders/${id}`, {
    method: "DELETE",
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Failed to delete purchase order");
  }
}
