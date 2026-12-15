export type AssistantRetrievalMode =
  | "VECTOR_SEARCH"
  | "STRUCTURED_QUERY"
  | "HYBRID";

export interface RagCitation {
  documentId: string;
  filename: string;
  pageNumber: number | null;
  snippet: string;
  similarity: number | null;
}

export interface ChatMessageRecord {
  id: string;
  role: "user" | "assistant";
  content: string;
  retrievalMode?: AssistantRetrievalMode | null;
  citations?: RagCitation[] | null;
  createdAt: string;
}

export interface ChatSessionSummary {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatSessionDetail extends ChatSessionSummary {
  messages: ChatMessageRecord[];
}

export interface AssistantQueryResponse {
  sessionId: string;
  answer: string;
  retrievalMode: AssistantRetrievalMode;
  citations: RagCitation[];
}
