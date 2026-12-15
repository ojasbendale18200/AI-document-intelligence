import crypto from "node:crypto";
import prisma from "../config/prisma.js";
import { createAuditLog } from "./audit.service.js";
import { chunkDocumentText } from "./chunking.service.js";
import {
  formatVectorLiteral,
  generateEmbeddings,
} from "./embedding.service.js";

export class RagIndexingError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode: number = 400,
  ) {
    super(message);
    this.name = "RagIndexingError";
  }
}

export async function indexDocumentForRag(
  documentId: string,
  organizationId?: string,
) {
  const document = await prisma.document.findFirst({
    where: {
      id: documentId,
      ...(organizationId ? { organizationId } : {}),
      deletedAt: null,
    },
    select: {
      id: true,
      filename: true,
      organizationId: true,
      extractedText: true,
      pageCount: true,
    },
  });

  if (!document) {
    throw new RagIndexingError(
      "Document not found",
      "DOCUMENT_NOT_FOUND",
      404,
    );
  }

  if (!document.extractedText?.trim()) {
    throw new RagIndexingError(
      "Extract text from the PDF before indexing for RAG",
      "TEXT_NOT_AVAILABLE",
      409,
    );
  }

  const chunks = chunkDocumentText(document.extractedText, {
    documentTitle: document.filename,
  });

  if (chunks.length === 0) {
    throw new RagIndexingError(
      "No indexable text chunks could be generated from this document",
      "EMPTY_CHUNKS",
      422,
    );
  }

  const vectors = await generateEmbeddings(chunks.map((c) => c.content));

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      DELETE FROM "DocumentChunk"
      WHERE "documentId" = ${document.id}
    `;

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const vectorLiteral = formatVectorLiteral(vectors[i]);
      const chunkId = crypto.randomUUID();
      const metadataJson = JSON.stringify({
        filename: document.filename,
        pageCount: document.pageCount,
      });

      await tx.$executeRaw`
        INSERT INTO "DocumentChunk" (
          "id",
          "documentId",
          "organizationId",
          "chunkIndex",
          "pageNumber",
          "content",
          "tokenCount",
          "embedding",
          "metadata",
          "createdAt"
        )
        VALUES (
          ${chunkId},
          ${document.id},
          ${document.organizationId},
          ${chunk.chunkIndex},
          ${chunk.pageNumber},
          ${chunk.content},
          ${chunk.tokenCount},
          ${vectorLiteral}::vector,
          ${metadataJson}::jsonb,
          NOW()
        )
      `;
    }

    await tx.$executeRaw`
      UPDATE "Document"
      SET "ragIndexedAt" = NOW(),
          "ragChunkCount" = ${chunks.length}
      WHERE "id" = ${document.id}
    `;
  });

  await createAuditLog({
    documentId: document.id,
    organizationId: document.organizationId,
    action: "DOCUMENT_INDEXED",
    entityType: "DOCUMENT",
    entityId: document.id,
    actorType: "SYSTEM",
    description: `Indexed ${chunks.length} vector chunk(s) for AI search`,
    metadata: {
      filename: document.filename,
      chunkCount: chunks.length,
    },
  });

  return {
    documentId: document.id,
    filename: document.filename,
    chunkCount: chunks.length,
  };
}

export async function indexOrganizationDocuments(
  organizationId: string,
  onlyUnindexed = true,
) {
  const docs = onlyUnindexed
    ? await prisma.$queryRaw<Array<{ id: string; filename: string }>>`
        SELECT id, filename
        FROM "Document"
        WHERE "organizationId" = ${organizationId}
          AND "deletedAt" IS NULL
          AND "extractedText" IS NOT NULL
          AND TRIM("extractedText") <> ''
          AND "ragIndexedAt" IS NULL
        ORDER BY "createdAt" DESC
      `
    : await prisma.$queryRaw<Array<{ id: string; filename: string }>>`
        SELECT id, filename
        FROM "Document"
        WHERE "organizationId" = ${organizationId}
          AND "deletedAt" IS NULL
          AND "extractedText" IS NOT NULL
          AND TRIM("extractedText") <> ''
        ORDER BY "createdAt" DESC
      `;

  let indexedCount = 0;
  let totalChunks = 0;
  const failures: Array<{ documentId: string; filename: string; error: string }> = [];

  for (const doc of docs) {
    try {
      const result = await indexDocumentForRag(doc.id, organizationId);
      indexedCount += 1;
      totalChunks += result.chunkCount;
    } catch (error) {
      failures.push({
        documentId: doc.id,
        filename: doc.filename,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return {
    totalCandidates: docs.length,
    indexedCount,
    failedCount: failures.length,
    totalChunks,
    failures,
  };
}
