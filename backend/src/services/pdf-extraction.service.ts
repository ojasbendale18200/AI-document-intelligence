import fs from "node:fs/promises";
import path from "node:path";
import type PDFParse from "pdf-parse";
// @ts-ignore - pdf-parse/index.js runs debug test code when imported in an ESM context
import pdfParseModule from "pdf-parse/lib/pdf-parse.js";

const pdfParse = pdfParseModule as typeof PDFParse;
import { Prisma } from "@prisma/client";
import prisma from "../config/prisma.js";
import { createAuditLog } from "./audit.service.js";
import { indexDocumentForRag } from "./rag-indexing.service.js";

// Keep this aligned with the storage directory used by Multer.
// This default assumes the backend development server is started
// with the backend directory as its current working directory.
const documentStorageDirectory = path.resolve(
  process.env.DOCUMENT_STORAGE_DIR || "storage/documents",
);

export class PdfExtractionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PdfExtractionError";
  }
}

export async function extractDocumentText(documentId: string) {
  const document = await prisma.document.findUnique({
    where: {
      id: documentId,
    },
  });

  if (!document) {
    throw new PdfExtractionError("Document not found");
  }

  if (document.mimeType !== "application/pdf") {
    throw new PdfExtractionError("The document is not a PDF");
  }

  const filePath = path.join(documentStorageDirectory, document.storageKey);

  let pdfBuffer: Buffer;

  try {
    pdfBuffer = await fs.readFile(filePath);
  } catch {
    throw new PdfExtractionError("The PDF file could not be found in storage");
  }

  let parsedPdf: Awaited<ReturnType<typeof pdfParse>>;

  try {
    parsedPdf = await pdfParse(pdfBuffer);
  } catch {
    throw new PdfExtractionError(
      "The PDF could not be parsed. It may be damaged or unsupported.",
    );
  }

  const extractedText = parsedPdf.text.trim();

  if (!extractedText) {
    throw new PdfExtractionError(
      "No extractable text was found. This PDF may require OCR.",
    );
  }

  const updatedDocument = await prisma.$transaction(async (tx) => {
    const doc = await tx.document.update({
      where: {
        id: document.id,
      },
      data: {
        extractedText,
        pageCount: parsedPdf.numpages,
        extractedAt: new Date(),
        status: "TEXT_EXTRACTED",
      },
    });

    // Invalidate stale downstream validation and PO match when PDF text is re-extracted.
    const existingInvoice = await tx.invoice.findUnique({
      where: { documentId: document.id },
      select: { id: true },
    });

    if (existingInvoice) {
      await tx.purchaseOrderMatch.deleteMany({
        where: { invoiceId: existingInvoice.id },
      });
      await tx.invoice.update({
        where: { id: existingInvoice.id },
        data: {
          validationPassed: null,
          validationDecision: null,
          validationIssues: Prisma.DbNull,
          validatedAt: null,
        },
      });
    }

    return doc;
  });

  await createAuditLog({
    documentId,

    action: "PDF_TEXT_EXTRACTED",

    entityType: "DOCUMENT",

    entityId: documentId,

    actorType: "SYSTEM",

    description: "PDF text extraction completed successfully",

    metadata: {
      pageCount: parsedPdf.numpages,
      extractedCharacters: parsedPdf.text.length,
    },
  });

  // Automatically index extracted text into pgvector for RAG search
  try {
    await indexDocumentForRag(document.id, document.organizationId);
  } catch (ragError) {
    console.warn(
      `[RAG] Auto-indexing skipped/failed for document ${document.id}:`,
      ragError instanceof Error ? ragError.message : ragError,
    );
  }

  return {
    document: updatedDocument,
    extractedText,
    pageCount: parsedPdf.numpages,
    characterCount: extractedText.length,
  };
}
