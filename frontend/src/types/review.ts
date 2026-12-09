export type ReviewStatus = "PENDING" | "IN_PROGRESS" | "RESOLVED";

export type ReviewDecision = "APPROVE" | "REJECT" | "CORRECT";

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface ValidationIssue {
  code: string;
  severity: "ERROR" | "WARNING";
  field?: string;
  message: string;
  expected?: number | null;
  actual?: number | null;
}

export interface PurchaseOrderMatchIssue {
  code: string;
  severity: "ERROR" | "WARNING";
  field: string;
  message: string;
  expected?: string | number | null;
  actual?: string | number | null;
}

export interface PurchaseOrderMatchData {
  id: string;
  status: string;
  issues: PurchaseOrderMatchIssue[] | null;
  matchedAt: string | null;
  purchaseOrder?: {
    id: string;
    poNumber: string;
    supplierName: string;
    currency: string;
    expectedTotal: number | string;
    lineItems?: Array<{
      id: string;
      description: string;
      quantity: number | string;
      unitPrice: number | string;
      expectedAmount: number | string;
    }>;
  } | null;
}

export interface ReviewInvoice {
  id: string;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  supplierName: string | null;
  currency: string | null;
  subtotal: number | null;
  taxAmount: number | null;
  totalAmount: number | null;
  purchaseOrderNumber: string | null;
  lineItems: InvoiceLineItem[] | null;
  validationIssues: ValidationIssue[] | null;
  validationPassed: boolean | null;
  purchaseOrderMatch?: PurchaseOrderMatchData | null;
}

export interface ReviewCountsResponse {
  PENDING: number;
  IN_PROGRESS: number;
  RESOLVED: number;
}

export interface ReviewDocument {
  id: string;
  filename: string;
  status: string;
  invoice: ReviewInvoice | null;
}

export interface ReviewTask {
  id: string;
  documentId: string;
  threadId: string;
  status: ReviewStatus;
  reasonCode: string;
  reason: string;
  decision: ReviewDecision | null;
  reviewerComment: string | null;
  assignedToId?: string | null;
  assignedTo?: { id: string; name: string; email: string } | null;
  reviewerId?: string | null;
  reviewer?: { id: string; name: string; email: string } | null;
  details: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  document: ReviewDocument;
}

export interface ReviewQueueResponse {
  count: number;
  tasks: ReviewTask[];
}

export interface ReviewDecisionPayload {
  decision: ReviewDecision;
  comment?: string;
}
