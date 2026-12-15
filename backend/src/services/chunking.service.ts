export interface PageTextInput {
  pageNumber: number;
  text: string;
}

export interface DocumentTextChunk {
  chunkIndex: number;
  pageNumber: number;
  content: string;
  tokenCount: number;
}

export interface ChunkingOptions {
  maxChars?: number;
  overlapChars?: number;
  documentTitle?: string;
}

const DEFAULT_MAX_CHARS = 1800; // ~450 tokens
const DEFAULT_OVERLAP_CHARS = 300; // ~75 tokens

function normalizeWhitespace(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function estimateTokenCount(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function findSplitPoint(text: string, maxChars: number): number {
  if (text.length <= maxChars) return text.length;

  const minBreak = Math.floor(maxChars * 0.55);
  const candidate = text.slice(0, maxChars);

  const separators = ["\n\n", "\n", ". ", "; ", " "];
  for (const sep of separators) {
    const idx = candidate.lastIndexOf(sep);
    if (idx >= minBreak) {
      return idx + sep.length;
    }
  }

  return maxChars;
}

function splitSinglePage(
  pageText: string,
  maxChars: number,
  overlapChars: number,
): string[] {
  const cleaned = normalizeWhitespace(pageText);
  if (!cleaned) return [];

  if (cleaned.length <= maxChars) {
    return [cleaned];
  }

  const parts: string[] = [];
  let cursor = 0;

  while (cursor < cleaned.length) {
    const remaining = cleaned.slice(cursor);
    if (remaining.length <= maxChars) {
      parts.push(remaining.trim());
      break;
    }

    const splitOffset = findSplitPoint(remaining, maxChars);
    const slice = remaining.slice(0, splitOffset).trim();
    if (slice) {
      parts.push(slice);
    }

    const step = Math.max(1, splitOffset - overlapChars);
    cursor += step;
  }

  return parts;
}

/**
 * Splits extracted document text into overlapping, page-aware chunks
 * suitable for pgvector embedding and grounded RAG citations.
 */
export function chunkDocumentText(
  input: string | PageTextInput[],
  options: ChunkingOptions = {},
): DocumentTextChunk[] {
  const maxChars = options.maxChars ?? DEFAULT_MAX_CHARS;
  const overlapChars = Math.min(
    options.overlapChars ?? DEFAULT_OVERLAP_CHARS,
    Math.floor(maxChars / 2),
  );

  const pages: PageTextInput[] = Array.isArray(input)
    ? input
    : input
        .split("\f")
        .map((pageText, idx) => ({
          pageNumber: idx + 1,
          text: pageText,
        }))
        .filter((p) => p.text.trim().length > 0);

  const chunks: DocumentTextChunk[] = [];
  let chunkIndex = 0;

  for (const page of pages) {
    const pageParts = splitSinglePage(page.text, maxChars, overlapChars);

    for (const part of pageParts) {
      const header = options.documentTitle
        ? `[Document: ${options.documentTitle} | Page ${page.pageNumber}]\n`
        : "";
      const content = `${header}${part}`;

      chunks.push({
        chunkIndex,
        pageNumber: page.pageNumber,
        content,
        tokenCount: estimateTokenCount(content),
      });
      chunkIndex += 1;
    }
  }

  return chunks;
}
