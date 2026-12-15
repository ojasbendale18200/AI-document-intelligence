import { Annotation } from "@langchain/langgraph";
import type { RagCitation } from "../../services/rag-answer.service.js";
import type {
  RagSearchHit,
  StructuredRagContext,
} from "../../services/rag-search.service.js";

export type AssistantRetrievalMode =
  | "VECTOR_SEARCH"
  | "STRUCTURED_QUERY"
  | "HYBRID";

export const AssistantState = Annotation.Root({
  organizationId: Annotation<string>(),
  question: Annotation<string>(),
  documentIds: Annotation<string[]>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),
  history: Annotation<Array<{ role: "user" | "assistant"; content: string }>>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),
  retrievalMode: Annotation<AssistantRetrievalMode>({
    reducer: (_prev, next) => next,
    default: () => "HYBRID",
  }),
  vectorHits: Annotation<RagSearchHit[]>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),
  structuredContext: Annotation<StructuredRagContext | null>({
    reducer: (_prev, next) => next,
    default: () => null,
  }),
  answer: Annotation<string>({
    reducer: (_prev, next) => next,
    default: () => "",
  }),
  citations: Annotation<RagCitation[]>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),
});

export type AssistantStateType = typeof AssistantState.State;
