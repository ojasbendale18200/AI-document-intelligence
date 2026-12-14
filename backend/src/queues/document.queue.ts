import { Queue } from "bullmq";
import { getBullMQConnectionOptions } from "../config/redis.js";

export const DOCUMENT_QUEUE_NAME = "invoice-processing";

export interface ProcessDocumentJobData {
  documentId: string;
  organizationId: string;
  userId: string | null;
  trigger: "upload" | "reprocess";
}

export interface ResumeReviewJobData {
  documentId: string;
  organizationId: string;
  userId: string | null;
  reviewTaskId: string;
  threadId: string;
  decision: "APPROVE" | "REJECT" | "CORRECT";
  comment?: string;
}

export type DocumentJobData = ProcessDocumentJobData | ResumeReviewJobData;

export const documentQueue = new Queue<DocumentJobData>(DOCUMENT_QUEUE_NAME, {
  connection: getBullMQConnectionOptions(),
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 2000,
    },
    removeOnComplete: {
      count: 200,
      age: 86400,
    },
    removeOnFail: false,
  },
});

export function getProcessJobId(documentId: string): string {
  return `doc-${documentId}`;
}

export function getReviewJobId(reviewTaskId: string): string {
  return `review-${reviewTaskId}`;
}

async function clearFinishedJobIfPresent(jobId: string): Promise<void> {
  const existing = await documentQueue.getJob(jobId);
  if (!existing) return;

  const state = await existing.getState();
  if (state === "completed" || state === "failed") {
    await existing.remove();
  }
}

export async function enqueueDocumentProcessing(
  data: ProcessDocumentJobData,
) {
  const jobId = getProcessJobId(data.documentId);
  await clearFinishedJobIfPresent(jobId);

  return documentQueue.add("process-document", data, { jobId });
}

export async function enqueueReviewResumption(data: ResumeReviewJobData) {
  const jobId = getReviewJobId(data.reviewTaskId);
  await clearFinishedJobIfPresent(jobId);

  return documentQueue.add("resume-review", data, { jobId });
}

export async function getDocumentJobStatus(documentId: string) {
  const jobId = getProcessJobId(documentId);
  const job = await documentQueue.getJob(jobId);
  if (!job) {
    return null;
  }

  const state = await job.getState();

  return {
    jobId: job.id ?? jobId,
    name: job.name,
    state,
    attemptsMade: job.attemptsMade,
    maxAttempts: job.opts.attempts ?? 3,
    failedReason: job.failedReason ?? null,
    timestamp: job.timestamp,
    processedOn: job.processedOn ?? null,
    finishedOn: job.finishedOn ?? null,
  };
}
