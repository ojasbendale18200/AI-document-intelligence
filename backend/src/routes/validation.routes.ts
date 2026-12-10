import { Router } from "express";

import prisma from "../config/prisma.js";
import {
  runInvoiceValidation,
  InvoiceValidationRunnerError,
} from "../services/invoice-validation-runner.service.js";
import {
  requireAuth,
  requirePermission,
} from "../middleware/auth.middleware.js";

const router = Router();

router.post(
  "/:id/validate",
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

    const result = await runInvoiceValidation(req.params.id);

    res.status(200).json({
      success: true,
      message: "Invoice validation completed",
      data: result,
    });
  } catch (error) {
    if (error instanceof InvoiceValidationRunnerError) {
      res.status(404).json({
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
