import type {
  ApiResponse,
  OverviewAnalytics,
  ProcessingAnalytics,
  FinancialAnalytics,
  ReviewAnalytics,
  TrendsAnalytics,
} from "@/src/types/analytics";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000";

function buildQueryString(params: { [key: string]: string | undefined }): string {
  const qs = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v!)}`)
    .join("&");
  return qs ? `?${qs}` : "";
}

export interface AnalyticsFilters {
  startDate?: string;
  endDate?: string;
  groupBy?: string;
}

export async function getOverviewAnalytics(
  filters: AnalyticsFilters = {}
): Promise<OverviewAnalytics> {
  const qs = buildQueryString(filters as { [key: string]: string | undefined });
  const res = await fetch(`${API_BASE_URL}/api/analytics/overview${qs}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Failed to fetch overview analytics");
  const json: ApiResponse<OverviewAnalytics> = await res.json();
  return json.data;
}

export async function getProcessingAnalytics(
  filters: AnalyticsFilters = {}
): Promise<ProcessingAnalytics> {
  const qs = buildQueryString(filters as { [key: string]: string | undefined });
  const res = await fetch(`${API_BASE_URL}/api/analytics/documents${qs}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Failed to fetch processing analytics");
  const json: ApiResponse<ProcessingAnalytics> = await res.json();
  return json.data;
}

export async function getFinancialAnalytics(
  filters: AnalyticsFilters = {}
): Promise<FinancialAnalytics> {
  const qs = buildQueryString(filters as { [key: string]: string | undefined });
  const res = await fetch(`${API_BASE_URL}/api/analytics/financial${qs}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Failed to fetch financial analytics");
  const json: ApiResponse<FinancialAnalytics> = await res.json();
  return json.data;
}

export async function getTrendsAnalytics(
  filters: AnalyticsFilters = {}
): Promise<TrendsAnalytics> {
  const qs = buildQueryString(filters as { [key: string]: string | undefined });
  const res = await fetch(`${API_BASE_URL}/api/analytics/trends${qs}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Failed to fetch trends analytics");
  const json: ApiResponse<TrendsAnalytics> = await res.json();
  return json.data;
}

export async function getReviewAnalytics(
  filters: AnalyticsFilters = {}
): Promise<ReviewAnalytics> {
  const qs = buildQueryString(filters as { [key: string]: string | undefined });
  const res = await fetch(`${API_BASE_URL}/api/analytics/reviews${qs}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Failed to fetch review analytics");
  const json: ApiResponse<ReviewAnalytics> = await res.json();
  return json.data;
}
