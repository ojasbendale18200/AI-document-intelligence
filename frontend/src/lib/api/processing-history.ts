import { apiFetch } from "./client";
import type { ProcessingHistoryResponse } from "@/src/types/processing-history";

export async function getProcessingHistory(
  documentId: string
): Promise<ProcessingHistoryResponse> {
  const response = await apiFetch(
    `/api/documents/${documentId}/processing-history`,
    { cache: "no-store" }
  );

  if (!response.ok) {
    throw new Error("Unable to fetch processing history");
  }

  return response.json();
}
