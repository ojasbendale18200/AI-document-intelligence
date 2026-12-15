import openai from "../config/openai.js";

export const EMBEDDING_MODEL =
  process.env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small";
export const EMBEDDING_DIMENSIONS = 1536;
const EMBEDDING_BATCH_SIZE = 64;

export class EmbeddingError extends Error {
  constructor(
    message: string,
    public readonly code: string = "EMBEDDING_ERROR",
  ) {
    super(message);
    this.name = "EmbeddingError";
  }
}

/**
 * Converts an array of text chunks into 1536-dimensional OpenAI embeddings
 * using batched API calls to stay well within token and payload limits.
 */
export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) {
    return [];
  }

  const sanitized = texts.map((t) => t.replace(/\s+/g, " ").trim() || " ");
  const allVectors: number[][] = [];

  for (let i = 0; i < sanitized.length; i += EMBEDDING_BATCH_SIZE) {
    const batch = sanitized.slice(i, i + EMBEDDING_BATCH_SIZE);

    const response = await openai.embeddings.create({
      model: EMBEDDING_MODEL,
      input: batch,
      dimensions: EMBEDDING_DIMENSIONS,
    });

    if (!response.data || response.data.length !== batch.length) {
      throw new EmbeddingError(
        "OpenAI returned an unexpected number of embeddings.",
        "EMBEDDING_COUNT_MISMATCH",
      );
    }

    const sorted = [...response.data].sort((a, b) => a.index - b.index);
    for (const item of sorted) {
      if (item.embedding.length !== EMBEDDING_DIMENSIONS) {
        throw new EmbeddingError(
          `Expected ${EMBEDDING_DIMENSIONS}-dim embedding, got ${item.embedding.length}.`,
          "EMBEDDING_DIMENSION_MISMATCH",
        );
      }
      allVectors.push(item.embedding);
    }
  }

  return allVectors;
}

/**
 * Generates a single 1536-dimensional embedding vector for a user's search query.
 */
export async function generateQueryEmbedding(query: string): Promise<number[]> {
  const trimmed = query.trim();
  if (!trimmed) {
    throw new EmbeddingError("Search query cannot be empty.", "EMPTY_QUERY");
  }

  const [vector] = await generateEmbeddings([trimmed]);
  if (!vector) {
    throw new EmbeddingError("Failed to generate query embedding.");
  }
  return vector;
}

/**
 * Formats a numeric vector array into a PostgreSQL pgvector literal string.
 */
export function formatVectorLiteral(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}
