import { Router } from "express";

import prisma from "../config/prisma.js";
import { reviewDecisionSchema } from "../validators/review.validator.js";
import { createAuditLog } from "../services/audit.service.js";
import { enqueueReviewResumption } from "../queues/document.queue.js";
import {
  requireAuth,
  requirePermission,
} from "../middleware/auth.middleware.js";

const router = Router();

// GET /api/reviews/counts
router.get(
  "/counts",
  requireAuth,
  requirePermission("REVIEW_VIEW"),
  async (req, res, next) => {
  try {
    const canSeeAll =
      req.user!.permissions.includes("REVIEW_ASSIGN") ||
      req.user!.role === "AUDITOR";
    const scopeWhere = canSeeAll
      ? { organizationId: req.organizationId! }
      : {
          organizationId: req.organizationId!,
          OR: [{ assignedToId: req.user!.id }, { assignedToId: null }],
        };

    const [pending, inProgress, resolved] = await Promise.all([
      prisma.reviewTask.count({ where: { ...scopeWhere, status: "PENDING" } }),
      prisma.reviewTask.count({ where: { ...scopeWhere, status: "IN_PROGRESS" } }),
      prisma.reviewTask.count({ where: { ...scopeWhere, status: "RESOLVED" } }),
    ]);

    res.status(200).json({
      PENDING: pending,
      IN_PROGRESS: inProgress,
      RESOLVED: resolved,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/reviews?status=PENDING
router.get(
  "/",
  requireAuth,
  requirePermission("REVIEW_VIEW"),
  async (req, res, next) => {
  try {
    const requestedStatus =
      typeof req.query.status === "string" ? req.query.status : "PENDING";

    const allowedStatuses = ["PENDING", "IN_PROGRESS", "RESOLVED"];

    if (!allowedStatuses.includes(requestedStatus)) {
      res.status(400).json({
        error: "Invalid review status.",
        allowedStatuses,
      });

      return;
    }

    const canSeeAll =
      req.user!.permissions.includes("REVIEW_ASSIGN") ||
      req.user!.role === "AUDITOR";

    const tasks = await prisma.reviewTask.findMany({
      where: {
        organizationId: req.organizationId!,
        status: requestedStatus,
        ...(canSeeAll
          ? {}
          : {
              OR: [{ assignedToId: req.user!.id }, { assignedToId: null }],
            }),
      },

      include: {
        assignedTo: {
          select: { id: true, name: true, email: true },
        },
        reviewer: {
          select: { id: true, name: true, email: true },
        },
        document: {
          include: {
            invoice: {
              include: {
                purchaseOrderMatch: {
                  include: {
                    purchaseOrder: {
                      include: {
                        lineItems: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },

      orderBy: {
        createdAt: "asc",
      },
    });

    res.status(200).json({
      count: tasks.length,
      tasks,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/reviews/:id
router.get(
  "/:id",
  requireAuth,
  requirePermission("REVIEW_VIEW"),
  async (req, res, next) => {
  try {
    const task = await prisma.reviewTask.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.organizationId!,
      },

      include: {
        assignedTo: {
          select: { id: true, name: true, email: true },
        },
        reviewer: {
          select: { id: true, name: true, email: true },
        },
        document: {
          include: {
            invoice: {
              include: {
                purchaseOrderMatch: {
                  include: {
                    purchaseOrder: {
                      include: {
                        lineItems: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!task) {
      res.status(404).json({
        error: "Review task not found.",
      });

      return;
    }

    res.status(200).json(task);
  } catch (error) {
    next(error);
  }
});

// POST /api/reviews/:id/decision
router.post(
  "/:id/decision",
  requireAuth,
  requirePermission("REVIEW_DECIDE"),
  async (req, res, next) => {
  try {
    // 1. Validate the request body.
    const parsed = reviewDecisionSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid review decision.",
        details: parsed.error.issues,
      });

      return;
    }

    const { decision, comment } = parsed.data;
    const reviewTaskId = req.params.id;

    // 2. Find the review task.
    const existingTask = await prisma.reviewTask.findFirst({
      where: {
        id: reviewTaskId,
        organizationId: req.organizationId!,
      },
    });

    if (!existingTask) {
      res.status(404).json({
        error: "Review task not found.",
      });

      return;
    }

    if (
      existingTask.assignedToId &&
      existingTask.assignedToId !== req.user!.id &&
      !req.user!.permissions.includes("REVIEW_ASSIGN")
    ) {
      res.status(403).json({
        error: "This review task is assigned to another reviewer.",
      });
      return;
    }

    // 3. Prevent an already-resolved task from being decided again.
    if (existingTask.status === "RESOLVED") {
      res.status(409).json({
        error: "This review task has already been resolved.",
      });

      return;
    }

    // This example accepts only new, pending tasks.
    if (existingTask.status !== "PENDING") {
      res.status(409).json({
        error: "This review task is not currently pending.",
        currentStatus: existingTask.status,
      });

      return;
    }

    // 4. Atomically claim the pending task and save the decision.
    const claimed = await prisma.reviewTask.updateMany({
      where: {
        id: reviewTaskId,
        status: "PENDING",
      },

      data: {
        status: "IN_PROGRESS",
        decision,
        reviewerComment: comment ?? null,
        reviewerId: req.user?.id ?? null,
      },
    });

    // Another request might have claimed the task first.
    if (claimed.count !== 1) {
      res.status(409).json({
        error: "This review task has already been claimed or updated.",
      });

      return;
    }

    // 5. Enqueue background workflow resumption using the saved LangGraph thread ID.
    let jobId: string | undefined;
    try {
      const job = await enqueueReviewResumption({
        documentId: existingTask.documentId,
        organizationId: req.organizationId!,
        userId: req.user?.id ?? null,
        reviewTaskId,
        threadId: existingTask.threadId,
        decision,
        comment,
      });
      jobId = job.id ?? undefined;
    } catch (error) {
      // Revert task back to PENDING if Redis queue is unavailable
      await prisma.reviewTask.update({
        where: { id: reviewTaskId },
        data: {
          status: "PENDING",
          decision: null,
          reviewerComment: null,
          reviewerId: null,
        },
      });
      next(error);
      return;
    }

    // 6. Return 202 Accepted immediately while the worker resumes LangGraph.
    res.status(202).json({
      message: "Review decision queued for workflow resumption.",
      reviewTaskId,
      status: "IN_PROGRESS",
      jobId,
    });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/reviews/:id/assign
router.patch(
  "/:id/assign",
  requireAuth,
  requirePermission("REVIEW_ASSIGN"),
  async (req, res, next) => {
    try {
      const assignedToId =
        typeof req.body?.assignedToId === "string" &&
        req.body.assignedToId.trim() !== ""
          ? req.body.assignedToId.trim()
          : null;

      const existingTask = await prisma.reviewTask.findFirst({
        where: {
          id: req.params.id,
          organizationId: req.organizationId!,
        },
      });

      if (!existingTask) {
        res.status(404).json({ error: "Review task not found." });
        return;
      }

      let assigneeName = "Unassigned";
      if (assignedToId) {
        const targetMembership = await prisma.organizationMember.findFirst({
          where: {
            userId: assignedToId,
            organizationId: req.organizationId!,
            user: { isActive: true },
          },
          include: {
            user: { select: { id: true, name: true, isActive: true } },
          },
        });
        if (!targetMembership || !targetMembership.user.isActive) {
          res.status(400).json({
            error: "Target reviewer not found in this organization or is inactive.",
          });
          return;
        }
        assigneeName = targetMembership.user.name;
      }

      const updated = await prisma.reviewTask.update({
        where: { id: req.params.id },
        data: { assignedToId },
        include: {
          assignedTo: { select: { id: true, name: true, email: true } },
        },
      });

      await createAuditLog({
        documentId: existingTask.documentId,
        organizationId: req.organizationId!,
        action: "REVIEW_ASSIGNED",
        entityType: "REVIEW_TASK",
        entityId: existingTask.id,
        actorType: "USER",
        actorId: req.user!.id,
        description: assignedToId
          ? `Review task assigned to ${assigneeName} by ${req.user!.name}`
          : `Review task unassigned by ${req.user!.name}`,
        metadata: { assignedToId, assigneeName },
      });

      res.status(200).json({
        success: true,
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  },
);

export default router;
