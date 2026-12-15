import { Prisma } from "@prisma/client";
import { Router } from "express";
import prisma from "../config/prisma.js";
import {
  createDocumentSchema,
  updateDocumentSchema,
} from "../validators/document.validator.js";
import fs from "node:fs/promises";
import { fileTypeFromFile } from "file-type";

import { documentStorageDirectory, uploadPdf } from "../config/multer.js";
import path from "node:path";
import { createAuditLog } from "../services/audit.service.js";
import {
  enqueueDocumentProcessing,
  getDocumentJobStatus,
} from "../queues/document.queue.js";
import {
  indexDocumentForRag,
  indexOrganizationDocuments,
  RagIndexingError,
} from "../services/rag-indexing.service.js";
import {
  requireAuth,
  requirePermission,
} from "../middleware/auth.middleware.js";

const router = Router();

// GET /api/documents
// Retrieve all non-deleted documents with stage progress metadata.
router.get(
  "/",
  requireAuth,
  requirePermission("DOCUMENT_VIEW"),
  async (req, res, next) => {
  try {
    const documents = await prisma.document.findMany({
      where: {
        organizationId: req.organizationId!,
        deletedAt: null,
      },
      include: {
        invoice: {
          select: {
            id: true,
            validatedAt: true,
            purchaseOrderMatch: {
              select: {
                id: true,
                status: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    res.status(200).json({
      success: true,
      data: documents,
    });
  } catch (error) {
    next(error);
  }
});

router.post(
  "/upload",
  requireAuth,
  requirePermission("DOCUMENT_UPLOAD"),
  (req, res, next) => {
    uploadPdf.single("file")(req, res, (error) => {
      if (error) {
        next(error);
        return;
      }

      next();
    });
  },
  async (req, res, next) => {
    let savedFilePath: string | undefined;

    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          message: "Please upload a PDF file using the 'file' field",
        });
        return;
      }

      savedFilePath = req.file.path;

      // Inspect the actual file contents rather than trusting the MIME type.
      const detectedType = await fileTypeFromFile(savedFilePath);

      if (detectedType?.mime !== "application/pdf") {
        await fs.unlink(savedFilePath);
        savedFilePath = undefined;

        res.status(400).json({
          success: false,
          message: "The uploaded file is not a valid PDF",
        });
        return;
      }

      const autoProcess =
        req.query.autoProcess === "true" || req.body?.autoProcess === "true";

      const document = await prisma.document.create({
        data: {
          filename: req.file.originalname,
          storageKey: req.file.filename,
          mimeType: detectedType.mime,
          size: req.file.size,
          status: autoProcess ? "QUEUED" : "UPLOADED",
          organizationId: req.organizationId!,
          uploadedById: req.user?.id ?? null,
        },
      });

      await createAuditLog({
        documentId: document.id,
        organizationId: req.organizationId!,
        action: "INVOICE_UPLOADED",
        entityType: "DOCUMENT",
        entityId: document.id,
        actorType: "USER",
        actorId: req.user?.id ?? null,
        description: `Invoice ${document.filename} uploaded by ${req.user?.name ?? "User"}`,
        metadata: {
          filename: document.filename,
          size: document.size,
          mimeType: document.mimeType,
        },
      });

      let jobId: string | undefined;
      if (autoProcess) {
        const job = await enqueueDocumentProcessing({
          documentId: document.id,
          organizationId: req.organizationId!,
          userId: req.user?.id ?? null,
          trigger: "upload",
        });
        jobId = job.id ?? undefined;
      }

      res.status(201).json({
        success: true,
        message: autoProcess
          ? "PDF uploaded and queued for background processing"
          : "PDF uploaded successfully",
        data: {
          ...document,
          ...(jobId ? { jobId } : {}),
        },
      });
    } catch (error) {
      // If saving the database record fails, remove the uploaded file
      // to avoid leaving an orphaned file on disk.
      if (savedFilePath) {
        try {
          await fs.unlink(savedFilePath);
        } catch (cleanupError) {
          console.error("Failed to clean up uploaded file:", cleanupError);
        }
      }

      next(error);
    }
  },
);

// POST /api/documents/reindex-all
// Index all extracted documents in the current organization for RAG search.
router.post(
  "/reindex-all",
  requireAuth,
  requirePermission("DOCUMENT_PROCESS"),
  async (req, res, next) => {
    try {
      const onlyUnindexed = req.query.force !== "true";
      const result = await indexOrganizationDocuments(
        req.organizationId!,
        onlyUnindexed,
      );

      res.status(200).json({
        success: true,
        message: `Indexed ${result.indexedCount} document(s) (${result.totalChunks} chunks).`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },
);

// POST /api/documents/:id/reindex
// Re-chunk and re-embed a single document into pgvector.
router.post(
  "/:id/reindex",
  requireAuth,
  requirePermission("DOCUMENT_PROCESS"),
  async (req, res, next) => {
    try {
      const result = await indexDocumentForRag(
        req.params.id,
        req.organizationId!,
      );

      res.status(200).json({
        success: true,
        message: `Indexed ${result.chunkCount} vector chunk(s) for ${result.filename}`,
        data: result,
      });
    } catch (error) {
      if (error instanceof RagIndexingError) {
        res.status(error.statusCode).json({
          success: false,
          code: error.code,
          message: error.message,
        });
        return;
      }
      next(error);
    }
  },
);

router.get(
  "/:id/text",
  requireAuth,
  requirePermission("DOCUMENT_VIEW"),
  async (req, res, next) => {
  try {
    const document = await prisma.document.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.organizationId!,
        deletedAt: null,
      },
      select: {
        id: true,
        filename: true,
        status: true,
        extractedText: true,
        pageCount: true,
        extractedAt: true,
      },
    });

    if (!document) {
      res.status(404).json({
        success: false,
        message: "Document not found",
      });

      return;
    }

    if (!document.extractedText) {
      res.status(409).json({
        success: false,
        message: "Text has not been extracted yet",
      });

      return;
    }

    res.status(200).json({
      success: true,
      data: document,
    });
  } catch (error) {
    next(error);
  }
});

router.get(
  "/:id/download",
  requireAuth,
  requirePermission("DOCUMENT_VIEW"),
  async (req, res, next) => {
  try {
    const document = await prisma.document.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.organizationId!,
      },
    });

    if (!document || document.deletedAt) {
      res.status(404).json({
        success: false,
        message: "Document not found",
      });
      return;
    }

    // storageKey is generated by the server, not supplied by the client.
    const filePath = path.join(documentStorageDirectory, document.storageKey);

    res.download(filePath, document.filename, (error) => {
      if (error && !res.headersSent) {
        next(error);
      }
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/documents/:id/process
// Enqueue the full LangGraph invoice processing workflow in BullMQ.
router.post(
  "/:id/process",
  requireAuth,
  requirePermission("DOCUMENT_PROCESS"),
  async (req, res, next) => {
  try {
    const documentId = req.params.id;
    const existing = await prisma.document.findFirst({
      where: {
        id: documentId,
        organizationId: req.organizationId!,
        deletedAt: null,
      },
      select: { id: true, filename: true, status: true },
    });

    if (!existing) {
      res.status(404).json({
        success: false,
        message: "Document not found",
      });
      return;
    }

    const threadId = `invoice-${documentId}`;

    const updatedDocument = await prisma.document.update({
      where: { id: documentId },
      data: { status: "QUEUED" },
      include: {
        invoice: {
          include: {
            purchaseOrderMatch: true,
          },
        },
        reviewTasks: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    const job = await enqueueDocumentProcessing({
      documentId,
      organizationId: req.organizationId!,
      userId: req.user?.id ?? null,
      trigger: "reprocess",
    });

    await createAuditLog({
      documentId,
      organizationId: req.organizationId!,
      action: "PROCESSING_QUEUED",
      entityType: "DOCUMENT",
      entityId: documentId,
      actorType: "USER",
      actorId: req.user?.id ?? null,
      description: `Document ${existing.filename} queued for background processing by ${req.user?.name ?? "User"}`,
      metadata: {
        jobId: job.id,
        threadId,
      },
    });

    res.status(202).json({
      success: true,
      message: "Document queued for background processing",
      data: {
        document: updatedDocument,
        threadId,
        jobId: job.id,
      },
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/documents/:id/job-status
// Inspect BullMQ background job state alongside PostgreSQL document status.
router.get(
  "/:id/job-status",
  requireAuth,
  requirePermission("DOCUMENT_VIEW"),
  async (req, res, next) => {
    try {
      const document = await prisma.document.findFirst({
        where: {
          id: req.params.id,
          organizationId: req.organizationId!,
          deletedAt: null,
        },
        select: {
          id: true,
          status: true,
        },
      });

      if (!document) {
        res.status(404).json({
          success: false,
          message: "Document not found",
        });
        return;
      }

      const job = await getDocumentJobStatus(document.id);

      res.status(200).json({
        success: true,
        data: {
          documentId: document.id,
          documentStatus: document.status,
          job,
        },
      });
    } catch (error) {
      next(error);
    }
  },
);

// GET /api/documents/:id
// Retrieve one document with extracted invoice and review tasks.
router.get(
  "/:id",
  requireAuth,
  requirePermission("DOCUMENT_VIEW"),
  async (req, res, next) => {
  try {
    const document = await prisma.document.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.organizationId!,
      },
      include: {
        invoice: {
          include: {
            purchaseOrderMatch: true,
          },
        },
        reviewTasks: {
          orderBy: {
            createdAt: "desc",
          },
        },
      },
    });

    if (!document || document.deletedAt) {
      res.status(404).json({
        success: false,
        message: "Document not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: document,
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/documents
// Create a document record.
router.post(
  "/",
  requireAuth,
  requirePermission("DOCUMENT_UPLOAD"),
  async (req, res, next) => {
  try {
    const validatedData = createDocumentSchema.parse(req.body);

    const document = await prisma.document.create({
      data: {
        filename: validatedData.filename,
        organizationId: req.organizationId!,
        uploadedById: req.user?.id ?? null,
      },
    });
    await createAuditLog({
      documentId: document.id,
      organizationId: req.organizationId!,

      action: "INVOICE_UPLOADED",

      entityType: "DOCUMENT",

      entityId: document.id,

      actorType: "SYSTEM",

      description: `Invoice ${document.filename} uploaded successfully`,

      metadata: {
        filename: document.filename,
        size: document.size,
        mimeType: document.mimeType,
      },
    });

    res.status(201).json({
      success: true,
      message: "Document created successfully",
      data: document,
    });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/documents/:id
// Update a document record.
router.patch(
  "/:id",
  requireAuth,
  requirePermission("DOCUMENT_PROCESS"),
  async (req, res, next) => {
  try {
    const validatedData = updateDocumentSchema.parse(req.body);

    const existing = await prisma.document.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.organizationId!,
        deletedAt: null,
      },
      select: { id: true },
    });

    if (!existing) {
      res.status(404).json({
        success: false,
        message: "Document not found",
      });
      return;
    }

    const document = await prisma.document.update({
      where: {
        id: req.params.id,
      },
      data: validatedData,
    });

    res.status(200).json({
      success: true,
      message: "Document updated successfully",
      data: document,
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/documents/:id
// Soft-delete a document record so associated invoice, review, and audit records remain intact.
router.delete(
  "/:id",
  requireAuth,
  requirePermission("DOCUMENT_DELETE"),
  async (req, res, next) => {
  try {
    const existing = await prisma.document.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.organizationId!,
      },
      select: { id: true, filename: true, deletedAt: true },
    });

    if (!existing || existing.deletedAt) {
      res.status(404).json({
        success: false,
        message: "Document not found",
      });
      return;
    }

    await prisma.document.update({
      where: {
        id: req.params.id,
      },
      data: {
        deletedAt: new Date(),
      },
    });

    await createAuditLog({
      documentId: existing.id,
      organizationId: req.organizationId!,
      action: "DOCUMENT_DELETED",
      entityType: "DOCUMENT",
      entityId: existing.id,
      actorType: "USER",
      actorId: req.user?.id ?? null,
      description: `Document ${existing.filename} was archived (soft deleted) by ${req.user?.name ?? "User"}`,
      metadata: {
        filename: existing.filename,
      },
    });

    res.status(200).json({
      success: true,
      message: "Document deleted successfully",
    });
  } catch (error) {
    next(error);
  }
});

export default router;
