import "dotenv/config";
import { Worker } from "bullmq";
import { initializeCheckpointer } from "../config/langgraph-checkpointer.js";
import prisma from "../config/prisma.js";
import { getBullMQConnectionOptions } from "../config/redis.js";
import { processDocumentJob } from "../jobs/document.processor.js";
import {
  DOCUMENT_QUEUE_NAME,
  type DocumentJobData,
} from "../queues/document.queue.js";
import { createAuditLog } from "../services/audit.service.js";

const WORKER_CONCURRENCY = Number(process.env.WORKER_CONCURRENCY ?? 3);

export function createDocumentWorker() {
  const worker = new Worker<DocumentJobData>(
    DOCUMENT_QUEUE_NAME,
    processDocumentJob,
    {
      connection: getBullMQConnectionOptions(),
      concurrency: WORKER_CONCURRENCY,
    },
  );

  worker.on("completed", (job) => {
    console.log(
      `[Worker] Job ${job.name} (${job.id}) completed for document ${job.data.documentId}`,
    );
  });

  worker.on("failed", async (job, err) => {
    if (!job) {
      console.error("[Worker] Job failed without job context:", err.message);
      return;
    }

    const maxAttempts = job.opts.attempts ?? 1;
    const isFinalFailure =
      err.name === "UnrecoverableError" || job.attemptsMade >= maxAttempts;

    console.error(
      `[Worker] Job ${job.name} (${job.id}) attempt ${job.attemptsMade}/${maxAttempts} failed:`,
      err.message,
    );

    if (!isFinalFailure) {
      return;
    }

    try {
      if (job.name === "process-document") {
        await prisma.document.updateMany({
          where: {
            id: job.data.documentId,
            organizationId: job.data.organizationId,
          },
          data: { status: "FAILED" },
        });
      }

      await createAuditLog({
        documentId: job.data.documentId,
        organizationId: job.data.organizationId,
        action: "PROCESSING_FAILED",
        entityType: "DOCUMENT",
        entityId: job.data.documentId,
        actorType: "SYSTEM",
        description: `Background job ${job.name} failed after ${job.attemptsMade} attempt(s): ${err.message}`,
        metadata: {
          jobId: job.id,
          jobName: job.name,
          attemptsMade: job.attemptsMade,
          error: err.message,
        },
      });
    } catch (logError) {
      console.error("[Worker] Failed to record final failure state:", logError);
    }
  });

  worker.on("error", (err) => {
    console.error("[Worker] BullMQ worker error:", err);
  });

  return worker;
}

async function startWorker() {
  await initializeCheckpointer();

  const worker = createDocumentWorker();
  console.log(
    `[Worker] Listening on queue "${DOCUMENT_QUEUE_NAME}" (concurrency=${WORKER_CONCURRENCY})`,
  );

  const shutdown = async (signal: string) => {
    console.log(`[Worker] Received ${signal}. Closing worker gracefully...`);
    await worker.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

startWorker().catch((error) => {
  console.error("Failed to start BullMQ worker:", error);
  process.exitCode = 1;
});
