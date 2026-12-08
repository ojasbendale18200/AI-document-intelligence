import type { InvoiceLineItem, ValidationIssue } from "./review";

export interface PurchaseOrderMatch {
  id: string;
  invoiceId: string;
  purchaseOrderId: string | null;
  status: string;
  discrepancyCount: number;
  issues: unknown;
  matchedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentInvoice {
  id: string;
  documentId: string;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  dueDate: string | null;
  supplierName: string | null;
  supplierTaxId: string | null;
  customerName: string | null;
  customerTaxId: string | null;
  purchaseOrderNumber: string | null;
  currency: string | null;
  subtotal: number | null;
  taxRatePercent: number | null;
  taxAmount: number | null;
  totalAmount: number | null;
  paymentTerms: string | null;
  lineItems: InvoiceLineItem[] | null;
  validationPassed: boolean | null;
  validationIssues: ValidationIssue[] | null;
  validatedAt: string | null;
  purchaseOrderMatch?: PurchaseOrderMatch | null;
}

export interface DocumentReviewTaskRef {
  id: string;
  status: string;
  decision: string | null;
  reasonCode: string;
  reasonMessage: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface DocumentRecord {
  id: string;
  filename: string;
  storageKey: string;
  mimeType: string;
  size: number;
  status: string;
  extractedText: string | null;
  pageCount: number | null;
  extractedAt: string | null;
  createdAt: string;
  updatedAt: string;
  invoice?: DocumentInvoice | null;
  reviewTasks?: DocumentReviewTaskRef[];
}
