import { apiFetch } from "./client";
import type {
  AssistantQueryResponse,
  AssistantRetrievalMode,
  ChatSessionDetail,
  ChatSessionSummary,
  RagCitation,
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

export async function streamAssistantQuery(
  input: {
    question: string;
    sessionId?: string;
    documentIds?: string[];
  },
  callbacks: {
    onMeta?: (meta: {
      sessionId: string;
      retrievalMode: AssistantRetrievalMode;
      citations: RagCitation[];
    }) => void;
    onDelta: (delta: string) => void;
    onDone?: (sessionId: string) => void;
  }
): Promise<void> {
  const res = await apiFetch("/api/assistant/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  if (!res.ok || !res.body) {
    const errJson = await res.json().catch(() => null);
    throw new Error(errJson?.message || "Failed to stream AI response.");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const processFrame = (frame: string) => {
    const lines = frame.split("\n");
    let eventName = "message";
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return;
    const payload = JSON.parse(dataLines.join("\n"));

    if (eventName === "meta") {
      callbacks.onMeta?.(payload);
    } else if (eventName === "delta" && payload.delta) {
      callbacks.onDelta(payload.delta);
    } else if (eventName === "done") {
      callbacks.onDone?.(payload.sessionId);
    } else if (eventName === "error") {
      throw new Error(payload.message || "Streaming error.");
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split("\n\n");
    buffer = frames.pop() ?? "";

    for (const frame of frames) {
      if (frame.trim()) {
        processFrame(frame);
      }
    }
  }

  if (buffer.trim()) {
    processFrame(buffer);
  }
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
