import { Command } from "@langchain/langgraph";
import { Prisma } from "@prisma/client";
import { Job, UnrecoverableError } from "bullmq";
import prisma from "../config/prisma.js";
import type {
  DocumentJobData,
  ProcessDocumentJobData,
  ResumeReviewJobData,
} from "../queues/document.queue.js";
import { createAuditLog } from "../services/audit.service.js";
import { invoiceProcessingGraph } from "../workflows/invoice-processing/invoice-processing.graph.js";

const PERMANENT_ERROR_PATTERNS = [
  "DOCUMENT_NOT_FOUND",
  "REVIEW_TASK_NOT_FOUND",
  "not a valid PDF",
  "No text could be extracted",
  "TEXT_NOT_AVAILABLE",
];

function isPermanentErrorMessage(message: string): boolean {
  const lower = message.toLowerCase();
  return PERMANENT_ERROR_PATTERNS.some((pattern) =>
    lower.includes(pattern.toLowerCase()),
  );
}

async function clearWorkflowStateForDocument(documentId: string) {
  const threadId = `invoice-${documentId}`;

  await prisma.$transaction(async (tx) => {
    const existingInvoice = await tx.invoice.findUnique({
      where: { documentId },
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
  });

  try {
    await prisma.$executeRawUnsafe(
      `DELETE FROM langgraph.checkpoint_writes WHERE thread_id = $1`,
      threadId,
    );
    await prisma.$executeRawUnsafe(
      `DELETE FROM langgraph.checkpoint_blobs WHERE thread_id = $1`,
      threadId,
    );
    await prisma.$executeRawUnsafe(
      `DELETE FROM langgraph.checkpoints WHERE thread_id = $1`,
      threadId,
    );
  } catch {
    // Ignore if checkpointer tables haven't been initialized yet
  }
}

async function handleProcessDocument(job: Job<ProcessDocumentJobData>) {
  const { documentId, organizationId } = job.data;

  const document = await prisma.document.findFirst({
    where: {
      id: documentId,
      organizationId,
      deletedAt: null,
    },
    select: {
      id: true,
      filename: true,
      organizationId: true,
    },
  });

  if (!document) {
    throw new UnrecoverableError(
      `DOCUMENT_NOT_FOUND: Document ${documentId} not found in organization ${organizationId}`,
    );
  }

  await clearWorkflowStateForDocument(documentId);

  await prisma.document.update({
    where: { id: documentId },
    data: { status: "PROCESSING" },
  });

  const threadId = `invoice-${documentId}`;
  const workflowResult = await invoiceProcessingGraph.invoke(
    { documentId },
    { configurable: { thread_id: threadId } },
  );

  if (workflowResult?.status === "FAILED") {
    const errorMessage =
      workflowResult.error || "Document processing workflow failed";
    if (isPermanentErrorMessage(errorMessage)) {
      throw new UnrecoverableError(errorMessage);
    }
    throw new Error(errorMessage);
  }

  return {
    documentId,
    organizationId,
    threadId,
    status: workflowResult?.status ?? "COMPLETED",
  };
}

async function handleResumeReview(job: Job<ResumeReviewJobData>) {
  const {
    documentId,
    organizationId,
    userId,
    reviewTaskId,
    threadId,
    decision,
    comment,
  } = job.data;

  const existingTask = await prisma.reviewTask.findFirst({
    where: {
      id: reviewTaskId,
      organizationId,
    },
  });

  if (!existingTask) {
    throw new UnrecoverableError(
      `REVIEW_TASK_NOT_FOUND: ReviewTask ${reviewTaskId} not found in organization ${organizationId}`,
    );
  }

  const config = {
    configurable: {
      thread_id: threadId,
    },
  };

  let workflowResult = null;
  const graphState = await invoiceProcessingGraph.getState(config);
  if (Array.isArray(graphState?.next) && graphState.next.length > 0) {
    workflowResult = await invoiceProcessingGraph.invoke(
      new Command({
        resume: {
          decision,
          comment,
        },
      }),
      config,
    );
  }

  const documentStatus =
    decision === "APPROVE"
      ? "APPROVED"
      : decision === "REJECT"
        ? "REJECTED"
        : "CORRECTION_REQUIRED";

  const updatedTask = await prisma.$transaction(async (tx) => {
    await tx.document.update({
      where: { id: documentId },
      data: { status: documentStatus },
    });

    return tx.reviewTask.update({
      where: { id: reviewTaskId },
      data: {
        status: "RESOLVED",
        resolvedAt: new Date(),
      },
    });
  });

  const actor = userId
    ? await prisma.user.findUnique({
        where: { id: userId },
        select: { name: true },
      })
    : null;

  await createAuditLog({
    documentId,
    organizationId,
    action: `REVIEW_${decision}`,
    entityType: "REVIEW_TASK",
    entityId: reviewTaskId,
    actorType: "USER",
    actorId: userId,
    description: `Invoice review decision: ${decision} by ${actor?.name ?? "Reviewer"}`,
    metadata: {
      decision,
      comment,
      jobId: job.id,
    },
  });

  return {
    reviewTaskId: updatedTask.id,
    documentStatus,
    workflowResult,
  };
}

export async function processDocumentJob(job: Job<DocumentJobData>) {
  if (job.name === "resume-review") {
    return handleResumeReview(job as Job<ResumeReviewJobData>);
  }

  return handleProcessDocument(job as Job<ProcessDocumentJobData>);
}
