import { apiFetch } from "./client";
import type { AuditLogResponse } from "@/src/types/audit";

export async function getAuditLogs(
  documentId: string
): Promise<AuditLogResponse> {
  const response = await apiFetch(`/api/audit-logs/documents/${documentId}`, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Unable to fetch audit history");
  }

  return response.json();
}
