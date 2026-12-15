import { apiFetch } from "./client";
import type {
  AssistantQueryResponse,
  ChatSessionDetail,
  ChatSessionSummary,
} from "@/src/types/assistant";

export async function queryAssistant(input: {
  question: string;
  sessionId?: string;
  documentIds?: string[];
}): Promise<AssistantQueryResponse> {
  const res = await apiFetch("/api/assistant/query", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Failed to query AI Assistant.");
  }
  return json.data;
}

export async function getAssistantSessions(): Promise<ChatSessionSummary[]> {
  const res = await apiFetch("/api/assistant/sessions", {
    cache: "no-store",
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Failed to load chat sessions.");
  }
  return json.data ?? [];
}

export async function getAssistantSession(
  id: string
): Promise<ChatSessionDetail> {
  const res = await apiFetch(
    `/api/assistant/sessions/${encodeURIComponent(id)}`,
    { cache: "no-store" }
  );
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Failed to load chat session.");
  }
  return json.data;
}

export async function deleteAssistantSession(id: string): Promise<void> {
  const res = await apiFetch(
    `/api/assistant/sessions/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Failed to delete chat session.");
  }
}
