import { END, START, StateGraph } from "@langchain/langgraph";
import { generateGroundedRagAnswer } from "../../services/rag-answer.service.js";
import {
  queryOrganizationStructuredData,
  searchOrganizationDocuments,
} from "../../services/rag-search.service.js";
import {
  AssistantState,
  type AssistantRetrievalMode,
  type AssistantStateType,
} from "./assistant.state.js";

const STRUCTURED_PATTERNS = [
  /mismatch/i,
  /differ/i,
  /discrepanc/i,
  /how many/i,
  /\bcount\b/i,
  /summarize.*month/i,
  /this month/i,
  /total spend/i,
  /all invoices/i,
  /list.*documents/i,
  /\breject/i,
  /\bapprov/i,
  /human review/i,
  /\boverdue\b/i,
  /due date/i,
  /\bcompare\b/i,
  /\bwhy\b/i,
];

const VECTOR_ONLY_PATTERNS = [
  /\bcontract\b/i,
  /\bagreement\b/i,
  /\bclause\b/i,
  /\bwarranty\b/i,
  /\btermination\b/i,
  /\bconfidential/i,
  /\bpenalty\b/i,
];

function classifyIntentNode(state: AssistantStateType) {
  const q = state.question.trim();

  if (state.documentIds.length > 0) {
    return { retrievalMode: "HYBRID" as AssistantRetrievalMode };
  }

  const matchesStructured = STRUCTURED_PATTERNS.some((rx) => rx.test(q));
  const matchesVectorOnly = VECTOR_ONLY_PATTERNS.some((rx) => rx.test(q));

  let retrievalMode: AssistantRetrievalMode = "HYBRID";
  if (matchesStructured && !matchesVectorOnly) {
    retrievalMode = "STRUCTURED_QUERY";
  } else if (matchesVectorOnly && !matchesStructured) {
    retrievalMode = "VECTOR_SEARCH";
  }

  return { retrievalMode };
}

async function retrieveContextNode(state: AssistantStateType) {
  const shouldRunVector =
    state.retrievalMode === "VECTOR_SEARCH" || state.retrievalMode === "HYBRID";
  const shouldRunStructured =
    state.retrievalMode === "STRUCTURED_QUERY" ||
    state.retrievalMode === "HYBRID";

  const [vectorHits, structuredContext] = await Promise.all([
    shouldRunVector
      ? searchOrganizationDocuments({
          organizationId: state.organizationId,
          query: state.question,
          topK: 6,
          minSimilarity: 0.2,
          documentIds: state.documentIds,
        })
      : Promise.resolve([]),
    shouldRunStructured
      ? queryOrganizationStructuredData(state.organizationId, state.documentIds)
      : Promise.resolve(null),
  ]);

  return {
    vectorHits,
    structuredContext,
  };
}

async function generateAnswerNode(state: AssistantStateType) {
  const { answer, citations } = await generateGroundedRagAnswer({
    question: state.question,
    vectorHits: state.vectorHits,
    structuredContext: state.structuredContext,
    history: state.history,
  });

  return {
    answer,
    citations,
  };
}

export const assistantGraph = new StateGraph(AssistantState)
  .addNode("classifyIntent", classifyIntentNode)
  .addNode("retrieveContext", retrieveContextNode)
  .addNode("generateAnswer", generateAnswerNode)
  .addEdge(START, "classifyIntent")
  .addEdge("classifyIntent", "retrieveContext")
  .addEdge("retrieveContext", "generateAnswer")
  .addEdge("generateAnswer", END)
  .compile();

/**
 * Runs only the intent-classification + retrieval nodes of the LangGraph workflow
 * so the SSE streaming route can stream tokens directly from OpenAI.
 */
export const assistantRetrievalGraph = new StateGraph(AssistantState)
  .addNode("classifyIntent", classifyIntentNode)
  .addNode("retrieveContext", retrieveContextNode)
  .addEdge(START, "classifyIntent")
  .addEdge("classifyIntent", "retrieveContext")
  .addEdge("retrieveContext", END)
  .compile();
