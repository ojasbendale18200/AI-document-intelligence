import prisma from "../config/prisma.js";

type CreateReviewTaskInput = {
  documentId: string;
  organizationId?: string;
  threadId: string;
  reasonCode: string;
  reason: string;
  details?: Record<string, unknown>;
};

export async function createOrUpdateReviewTask(input: CreateReviewTaskInput) {
  let organizationId = input.organizationId;
  if (!organizationId) {
    const doc = await prisma.document.findUnique({
      where: { id: input.documentId },
      select: { organizationId: true },
    });
    if (!doc) {
      throw new Error("DOCUMENT_NOT_FOUND");
    }
    organizationId = doc.organizationId;
  }

  return prisma.reviewTask.upsert({
    where: {
      threadId: input.threadId,
    },

    create: {
      documentId: input.documentId,
      organizationId,
      threadId: input.threadId,
      reasonCode: input.reasonCode,
      reason: input.reason,
      details: input.details
        ? JSON.parse(JSON.stringify(input.details))
        : undefined,
      status: "PENDING",
    },

    update: {
      reasonCode: input.reasonCode,
      reason: input.reason,
      details: input.details
        ? JSON.parse(JSON.stringify(input.details))
        : undefined,
      status: "PENDING",
      decision: null,
      reviewerComment: null,
      resolvedAt: null,
    },
  });
}
