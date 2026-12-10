import { Router } from "express";

import prisma from "../config/prisma.js";
import {
  requireAuth,
  requirePermission,
} from "../middleware/auth.middleware.js";

const router = Router();

// GET /api/audit-logs/documents/:documentId
router.get(
  "/documents/:documentId",
  requireAuth,
  requirePermission("AUDIT_VIEW"),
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
      },
    });

    if (!document) {
      return res.status(404).json({
        message: "Document not found",
      });
    }

    const auditLogs = await prisma.auditLog.findMany({
      where: {
        documentId,
        organizationId: req.organizationId!,
      },
      include: {
        actor: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.status(200).json({
      count: auditLogs.length,
      logs: auditLogs,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
