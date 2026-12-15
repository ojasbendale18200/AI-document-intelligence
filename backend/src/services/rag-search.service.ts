import { Prisma } from "@prisma/client";
import prisma from "../config/prisma.js";
import {
  formatVectorLiteral,
  generateQueryEmbedding,
} from "./embedding.service.js";

export interface RagSearchHit {
  chunkId: string;
  documentId: string;
  filename: string;
  pageNumber: number | null;
  chunkIndex: number;
  content: string;
  similarity: number;
}

export interface SearchOrganizationDocumentsInput {
  organizationId: string;
  query: string;
  topK?: number;
  minSimilarity?: number;
  documentIds?: string[];
}

/**
 * Performs tenant-isolated semantic vector search over DocumentChunk rows
 * using pgvector cosine distance (<=>).
 */
export async function searchOrganizationDocuments(
  input: SearchOrganizationDocumentsInput,
): Promise<RagSearchHit[]> {
  const topK = Math.min(Math.max(input.topK ?? 6, 1), 20);
  const minSimilarity = input.minSimilarity ?? 0.2;

  const queryVector = await generateQueryEmbedding(input.query);
  const vectorLiteral = formatVectorLiteral(queryVector);

  const docFilter =
    input.documentIds && input.documentIds.length > 0
      ? Prisma.sql`AND c."documentId" IN (${Prisma.join(input.documentIds)})`
      : Prisma.empty;

  const rows = await prisma.$queryRaw<
    Array<{
      chunkId: string;
      documentId: string;
      filename: string;
      pageNumber: number | null;
      chunkIndex: number;
      content: string;
      similarity: number;
    }>
  >`
    SELECT
      c.id AS "chunkId",
      c."documentId",
      d.filename,
      c."pageNumber",
      c."chunkIndex",
      c.content,
      (1 - (c.embedding <=> ${vectorLiteral}::vector))::float AS similarity
    FROM "DocumentChunk" c
    INNER JOIN "Document" d ON d.id = c."documentId"
    WHERE c."organizationId" = ${input.organizationId}
      AND d."organizationId" = ${input.organizationId}
      AND d."deletedAt" IS NULL
      ${docFilter}
    ORDER BY c.embedding <=> ${vectorLiteral}::vector ASC
    LIMIT ${topK}
  `;

  return rows
    .map((r) => ({
      ...r,
      similarity: Number(r.similarity.toFixed(4)),
    }))
    .filter((r) => r.similarity >= minSimilarity);
}

export interface StructuredRagContext {
  documentSummary: {
    totalDocuments: number;
    uploadedThisMonth: number;
    byStatus: Record<string, number>;
  };
  recentDocuments: Array<{
    documentId: string;
    filename: string;
    status: string;
    createdAt: string;
  }>;
  invoices: Array<{
    documentId: string;
    filename: string;
    invoiceNumber: string | null;
    invoiceDate: string | null;
    dueDate: string | null;
    supplierName: string | null;
    purchaseOrderNumber: string | null;
    currency: string | null;
    subtotal: number | null;
    taxAmount: number | null;
    totalAmount: number | null;
    paymentTerms: string | null;
    validationPassed: boolean | null;
    validationDecision: string | null;
    validationIssues: unknown;
  }>;
  reviewTasks: Array<{
    documentId: string;
    filename: string;
    status: string;
    decision: string | null;
    reasonCode: string;
    reason: string;
    reviewerComment: string | null;
    reviewerName: string | null;
    resolvedAt: string | null;
  }>;
  poMismatches: Array<{
    documentId: string;
    filename: string;
    invoiceNumber: string | null;
    invoiceTotal: number | null;
    poNumber: string;
    poExpectedTotal: number;
    currency: string;
    status: string;
    issues: unknown;
  }>;
  comparedDocuments?: Array<{
    documentId: string;
    filename: string;
    status: string;
    invoice: {
      invoiceNumber: string | null;
      invoiceDate: string | null;
      dueDate: string | null;
      supplierName: string | null;
      purchaseOrderNumber: string | null;
      currency: string | null;
      subtotal: number | null;
      taxAmount: number | null;
      totalAmount: number | null;
      paymentTerms: string | null;
      lineItems: unknown;
      validationPassed: boolean | null;
      validationDecision: string | null;
      validationIssues: unknown;
    } | null;
    latestReview: {
      status: string;
      decision: string | null;
      reasonCode: string;
      reason: string;
      reviewerComment: string | null;
    } | null;
  }>;
}

/**
 * Fetches tenant-isolated structured financial and document metadata from PostgreSQL
 * to complement vector search for exact aggregations, PO mismatches, review decisions, and due dates.
 */
export async function queryOrganizationStructuredData(
  organizationId: string,
  documentIds: string[] = [],
): Promise<StructuredRagContext> {
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const [documents, invoices, matches, reviewTasks, comparedDocs] =
    await Promise.all([
      prisma.document.findMany({
        where: { organizationId, deletedAt: null },
        select: {
          id: true,
          filename: true,
          status: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),

      prisma.invoice.findMany({
        where: {
          organizationId,
          document: { deletedAt: null },
        },
        select: {
          documentId: true,
          invoiceNumber: true,
          invoiceDate: true,
          dueDate: true,
          supplierName: true,
          purchaseOrderNumber: true,
          currency: true,
          subtotal: true,
          taxAmount: true,
          totalAmount: true,
          paymentTerms: true,
          validationPassed: true,
          validationDecision: true,
          validationIssues: true,
          document: { select: { filename: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),

      prisma.purchaseOrderMatch.findMany({
        where: {
          invoice: {
            organizationId,
            document: { deletedAt: null },
          },
        },
        select: {
          status: true,
          issues: true,
          invoice: {
            select: {
              documentId: true,
              invoiceNumber: true,
              totalAmount: true,
              document: { select: { filename: true } },
            },
          },
          purchaseOrder: {
            select: {
              poNumber: true,
              expectedTotal: true,
              currency: true,
            },
          },
        },
        orderBy: { matchedAt: "desc" },
        take: 50,
      }),

      prisma.reviewTask.findMany({
        where: {
          organizationId,
          document: { deletedAt: null },
        },
        select: {
          documentId: true,
          status: true,
          decision: true,
          reasonCode: true,
          reason: true,
          reviewerComment: true,
          resolvedAt: true,
          document: { select: { filename: true } },
          reviewer: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),

      documentIds.length > 0
        ? prisma.document.findMany({
            where: {
              id: { in: documentIds },
              organizationId,
              deletedAt: null,
            },
            select: {
              id: true,
              filename: true,
              status: true,
              invoice: {
                select: {
                  invoiceNumber: true,
                  invoiceDate: true,
                  dueDate: true,
                  supplierName: true,
                  purchaseOrderNumber: true,
                  currency: true,
                  subtotal: true,
                  taxAmount: true,
                  totalAmount: true,
                  paymentTerms: true,
                  lineItems: true,
                  validationPassed: true,
                  validationDecision: true,
                  validationIssues: true,
                },
              },
              reviewTasks: {
                select: {
                  status: true,
                  decision: true,
                  reasonCode: true,
                  reason: true,
                  reviewerComment: true,
                },
                orderBy: { createdAt: "desc" },
                take: 1,
              },
            },
          })
        : Promise.resolve([]),
    ]);

  const byStatus: Record<string, number> = {};
  let uploadedThisMonth = 0;
  for (const d of documents) {
    byStatus[d.status] = (byStatus[d.status] ?? 0) + 1;
    if (d.createdAt >= monthStart) {
      uploadedThisMonth += 1;
    }
  }

  return {
    documentSummary: {
      totalDocuments: documents.length,
      uploadedThisMonth,
      byStatus,
    },
    recentDocuments: documents.slice(0, 20).map((d) => ({
      documentId: d.id,
      filename: d.filename,
      status: d.status,
      createdAt: d.createdAt.toISOString(),
    })),
    invoices: invoices.map((inv) => ({
      documentId: inv.documentId,
      filename: inv.document.filename,
      invoiceNumber: inv.invoiceNumber,
      invoiceDate: inv.invoiceDate,
      dueDate: inv.dueDate,
      supplierName: inv.supplierName,
      purchaseOrderNumber: inv.purchaseOrderNumber,
      currency: inv.currency,
      subtotal: inv.subtotal,
      taxAmount: inv.taxAmount,
      totalAmount: inv.totalAmount,
      paymentTerms: inv.paymentTerms,
      validationPassed: inv.validationPassed,
      validationDecision: inv.validationDecision,
      validationIssues: inv.validationIssues,
    })),
    reviewTasks: reviewTasks.map((rt) => ({
      documentId: rt.documentId,
      filename: rt.document.filename,
      status: rt.status,
      decision: rt.decision,
      reasonCode: rt.reasonCode,
      reason: rt.reason,
      reviewerComment: rt.reviewerComment,
      reviewerName: rt.reviewer?.name ?? null,
      resolvedAt: rt.resolvedAt ? rt.resolvedAt.toISOString() : null,
    })),
    poMismatches: matches
      .filter((m) => m.status === "MISMATCH")
      .map((m) => ({
        documentId: m.invoice.documentId,
        filename: m.invoice.document.filename,
        invoiceNumber: m.invoice.invoiceNumber,
        invoiceTotal: m.invoice.totalAmount,
        poNumber: m.purchaseOrder.poNumber,
        poExpectedTotal: Number(m.purchaseOrder.expectedTotal),
        currency: m.purchaseOrder.currency,
        status: m.status,
        issues: m.issues,
      })),
    ...(comparedDocs.length > 0
      ? {
          comparedDocuments: comparedDocs.map((cd) => ({
            documentId: cd.id,
            filename: cd.filename,
            status: cd.status,
            invoice: cd.invoice,
            latestReview: cd.reviewTasks[0] ?? null,
          })),
        }
      : {}),
  };
}
