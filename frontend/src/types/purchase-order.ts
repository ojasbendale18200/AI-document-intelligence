export interface PurchaseOrderLineItem {
  id?: string;
  description: string;
  quantity: number | string;
  unitPrice: number | string;
  expectedAmount: number | string;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierName: string;
  supplierTaxId: string | null;
  buyerName: string;
  currency: string;
  orderDate: string | null;
  expectedTotal: number | string;
  createdAt: string;
  updatedAt: string;
  lineItems: PurchaseOrderLineItem[];
  _count?: {
    matches: number;
  };
}

export interface CreatePurchaseOrderPayload {
  poNumber: string;
  supplierName: string;
  supplierTaxId?: string | null;
  buyerName: string;
  currency: string;
  orderDate?: string | null;
  expectedTotal: number;
  lineItems: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    expectedAmount: number;
  }>;
}
