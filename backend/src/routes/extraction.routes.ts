import { Router } from "express";
import prisma from "../config/prisma.js";
import {
  extractDocumentText,
  PdfExtractionError,
} from "../services/pdf-extraction.service.js";
import {
  requireAuth,
  requirePermission,
} from "../middleware/auth.middleware.js";

const router = Router();

router.post(
  "/:id/extract",
  requireAuth,
  requirePermission("DOCUMENT_PROCESS"),
  async (req, res, next) => {
  try {
    const ownedDoc = await prisma.document.findFirst({
      where: { id: req.params.id, organizationId: req.organizationId!, deletedAt: null },
      select: { id: true },
    });
    if (!ownedDoc) {
      res.status(404).json({ success: false, message: "Document not found" });
      return;
    }

    const result = await extractDocumentText(req.params.id);

    res.status(200).json({
      success: true,
      message: "PDF text extracted successfully",
      data: {
        id: result.document.id,
        filename: result.document.filename,
        status: result.document.status,
        pageCount: result.pageCount,
        characterCount: result.characterCount,
        extractedText: result.extractedText,
      },
    });
  } catch (error) {
    if (error instanceof PdfExtractionError) {
      const statusCode = error.message === "Document not found" ? 404 : 422;

      res.status(statusCode).json({
        success: false,
        message: error.message,
      });

      return;
    }

    next(error);
  }
});

export default router;
