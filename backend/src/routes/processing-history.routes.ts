import { Router } from "express";

import prisma from "../config/prisma.js";
import {
  requireAuth,
  requirePermission,
} from "../middleware/auth.middleware.js";

const router = Router();

// GET /api/documents/:documentId/processing-history

router.get(
  "/:documentId/processing-history",
  requireAuth,
  requirePermission("DOCUMENT_VIEW"),
  async (req, res, next) => {
  try {
    const { documentId } = req.params;

    const document = await prisma.document.findFirst({
      where: {
        id: documentId,
        organizationId: req.organizationId!,
      },

      select: {
        id: true,
        filename: true,
        status: true,
      },
    });

    if (!document) {
      return res.status(404).json({
        message: "Document not found",
      });
    }

    const steps = await prisma.documentProcessingStep.findMany({
      where: {
        documentId,
        organizationId: req.organizationId!,
      },

      orderBy: {
        createdAt: "asc",
      },
    });

    // Determine the latest workflow run (from the most recent extractText onward)
    const lastRunStartIdx = steps.reduce(
      (idx, s, i) => (s.stepName === "extractText" ? i : idx),
      -1,
    );
    const latestRunSteps =
      lastRunStartIdx >= 0 ? steps.slice(lastRunStartIdx) : steps;

    const hasCompletedWorkflow = latestRunSteps.some(
      (s) => s.stepName === "complete" && s.status === "COMPLETED",
    );
    const hasFailedStep = latestRunSteps.some((s) => s.status === "FAILED");
    const isWaitingForReview =
      document.status === "REVIEW_REQUIRED" ||
      document.status === "CORRECTION_REQUIRED" ||
      latestRunSteps.some(
        (s) => s.stepName === "humanReview" && s.status === "PROCESSING",
      );
    const isStillProcessing =
      document.status === "PROCESSING" ||
      latestRunSteps.some((s) => s.status === "PROCESSING");

    let workflowStatus:
      | "COMPLETED"
      | "FAILED"
      | "WAITING_FOR_REVIEW"
      | "PROCESSING"
      | "PENDING" = "PENDING";

    if (hasFailedStep || document.status === "FAILED") {
      workflowStatus = "FAILED";
    } else if (isWaitingForReview) {
      workflowStatus = "WAITING_FOR_REVIEW";
    } else if (
      hasCompletedWorkflow ||
      document.status === "COMPLETED" ||
      document.status === "APPROVED" ||
      document.status === "PO_MATCHED"
    ) {
      workflowStatus = "COMPLETED";
    } else if (isStillProcessing) {
      workflowStatus = "PROCESSING";
    } else if (latestRunSteps.length > 0) {
      workflowStatus = "COMPLETED";
    }

    return res.status(200).json({
      documentId,
      currentStatus: document.status,
      workflowStatus,
      count: steps.length,
      steps,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
