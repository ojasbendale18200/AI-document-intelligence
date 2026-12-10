import prisma from "../config/prisma.js";
import type { Prisma } from "@prisma/client";

interface CreateAuditLogInput {
  organizationId?: string | null;

  documentId?: string | null;

  action: string;

  entityType: string;

  entityId?: string | null;

  actorType?: string;

  actorId?: string | null;

  description: string;

  metadata?: Record<string, unknown>;
}

export async function createAuditLog(data: CreateAuditLogInput) {
  let organizationId = data.organizationId ?? null;

  if (!organizationId && data.documentId) {
    const doc = await prisma.document.findUnique({
      where: { id: data.documentId },
      select: { organizationId: true },
    });
    organizationId = doc?.organizationId ?? null;
  }

  if (!organizationId && data.actorId) {
    const membership = await prisma.organizationMember.findUnique({
      where: { userId: data.actorId },
      select: { organizationId: true },
    });
    organizationId = membership?.organizationId ?? null;
  }

  if (!organizationId) {
    throw new Error("AUDIT_LOG_MISSING_ORGANIZATION_ID");
  }

  const auditLog = await prisma.auditLog.create({
    data: {
      organizationId,

      documentId: data.documentId ?? null,

      action: data.action,

      entityType: data.entityType,

      entityId: data.entityId ?? null,

      actorType: data.actorType ?? "SYSTEM",

      actorId: data.actorId ?? null,

      description: data.description,

      metadata: data.metadata
        ? (data.metadata as Prisma.InputJsonValue)
        : undefined,
    },
  });

  return auditLog;
}
