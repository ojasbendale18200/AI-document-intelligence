import { Router } from "express";

import prisma from "../config/prisma.js";
import {
  extractInvoiceData,
  InvoiceExtractionError,
} from "../services/invoice-extraction.service.js";
import {
  requireAuth,
  requirePermission,
} from "../middleware/auth.middleware.js";

const router = Router();

router.post(
  "/:id/analyze",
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

    const invoice = await extractInvoiceData(req.params.id);

    res.status(200).json({
      success: true,
      message: "Invoice data extracted successfully",
      data: invoice,
    });
  } catch (error) {
    if (error instanceof InvoiceExtractionError) {
      const statusCode =
        error.code === "DOCUMENT_NOT_FOUND"
          ? 404
          : error.code === "TEXT_NOT_AVAILABLE"
            ? 409
            : 422;

      res.status(statusCode).json({
        success: false,
        code: error.code,
        message: error.message,
      });

      return;
    }

    next(error);
  }
});

export default router;
