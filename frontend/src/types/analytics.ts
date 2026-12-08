/* ── Overview response types ──────────────── */

export interface OverviewDocuments {
  total: number;
  uploaded: number;
  processing: number;
  textExtracted?: number;
  aiExtracted?: number;
  validationPassed?: number;
  completed: number;
  poMatched?: number;
  reviewRequired: number;
  correctionRequired?: number;
  approved: number;
  rejected: number;
  failed: number;
  statusCounts?: Record<string, number>;
}

export interface OverviewReviews {
  pending: number;
  inProgress: number;
  resolved: number;
  approved: number;
  rejected: number;
  correctionRequested: number;
}

export interface OverviewFinancial {
  invoiceCount: number;
  totalInvoiceValue: number;
  averageInvoiceValue: number;
}

export interface OverviewAnalytics {
  documents: OverviewDocuments;
  reviews: OverviewReviews;
  financial: OverviewFinancial;
}

/* ── Processing analytics response types ──── */

export interface ProcessingSummary {
  totalSteps: number;
  completed: number;
  failed: number;
  skipped: number;
  processing: number;
  pending: number;
  successRate: number;
  averageDurationMs: number;
}

export interface StepPerformance {
  stepName: string;
  completed: number;
  failed: number;
  skipped: number;
  averageDurationMs: number;
}

export interface ProcessingAnalytics {
  summary: ProcessingSummary;
  stepPerformance: StepPerformance[];
}

/* ── Financial analytics response types ───── */

export interface CurrencySummary {
  currency: string;
  invoiceCount: number;
  totalSubtotal: number;
  totalTax: number;
  totalInvoiceValue: number;
  averageInvoiceValue: number;
}

export interface SupplierSpending {
  supplierName: string;
  currency: string;
  invoiceCount: number;
  totalInvoiceValue: number;
}

export interface FinancialAnalytics {
  summary: { totalInvoices: number };
  currencySummary: CurrencySummary[];
  topSuppliers: SupplierSpending[];
}

/* ── Trends analytics response types ──────── */

export interface DocumentTrend {
  period: string;
  count: number;
}

export interface ProcessingTrend {
  period: string;
  status: string;
  count: number;
}

export interface ReviewTrend {
  period: string;
  decision: string;
  count: number;
}

export interface FinancialTrend {
  period: string;
  currency: string;
  totalValue: number;
  invoiceCount: number;
}

export interface TrendsAnalytics {
  groupBy: string;
  documents: DocumentTrend[];
  processing: ProcessingTrend[];
  reviews: ReviewTrend[];
  financial: FinancialTrend[];
}

/* ── Review analytics response types ─────── */

export interface ReviewAnalyticsSummary {
  totalReviews: number;
  pending: number;
  inProgress: number;
  resolved: number;
  approved: number;
  rejected: number;
  correctionRequested: number;
  approvalRate: number;
  averageResolutionTimeHours: number;
}

export interface ReviewReasonDistribution {
  reasonCode: string;
  count: number;
}

export interface ReviewAnalytics {
  summary: ReviewAnalyticsSummary;
  reasonDistribution: ReviewReasonDistribution[];
}

/* ── API wrapper response types ──────────── */

export interface ApiResponse<T> {
  success: boolean;
  data: T;
}

export type GroupBy = "day" | "week" | "month";
