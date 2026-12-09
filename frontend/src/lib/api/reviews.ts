import { apiFetch } from "./client";
import type {
  ReviewCountsResponse,
  ReviewDecisionPayload,
  ReviewQueueResponse,
  ReviewTask,
} from "@/src/types/review";

async function readError(response: Response): Promise<string> {
  try {
    const body = await response.json();
    return (
      body.error ??
      body.message ??
      `Request failed with status ${response.status}`
    );
  } catch {
    return `Request failed with status ${response.status}`;
  }
}

export async function getReviews(
  status = "PENDING"
): Promise<ReviewQueueResponse> {
  const params = new URLSearchParams({ status });
  const response = await apiFetch(`/api/reviews?${params.toString()}`, {
    cache: "no-store",
  });
  if (!response.ok) throw new Error(await readError(response));
  return response.json();
}

export async function getReviewCounts(): Promise<ReviewCountsResponse> {
  const response = await apiFetch("/api/reviews/counts", {
    cache: "no-store",
  });
  if (!response.ok) throw new Error(await readError(response));
  return response.json();
}

export async function getReviewById(id: string): Promise<ReviewTask> {
  const response = await apiFetch(
    `/api/reviews/${encodeURIComponent(id)}`,
    { cache: "no-store" }
  );
  if (!response.ok) throw new Error(await readError(response));
  return response.json();
}

export async function submitReviewDecision(
  id: string,
  payload: ReviewDecisionPayload
) {
  const response = await apiFetch(
    `/api/reviews/${encodeURIComponent(id)}/decision`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }
  );
  if (!response.ok) throw new Error(await readError(response));
  return response.json();
}

export async function assignReviewTask(
  id: string,
  assignedToId: string | null
) {
  const response = await apiFetch(
    `/api/reviews/${encodeURIComponent(id)}/assign`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assignedToId }),
    }
  );
  if (!response.ok) throw new Error(await readError(response));
  return response.json();
}
