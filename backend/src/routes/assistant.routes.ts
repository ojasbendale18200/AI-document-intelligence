import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import prisma from "../config/prisma.js";
import {
  requireAuth,
  requirePermission,
} from "../middleware/auth.middleware.js";
import { createAuditLog } from "../services/audit.service.js";
import {
  buildCitations,
  streamGroundedRagAnswer,
} from "../services/rag-answer.service.js";
import {
  assistantGraph,
  assistantRetrievalGraph,
} from "../workflows/assistant/assistant.graph.js";

const router = Router();

router.use(requireAuth, requirePermission("ASSISTANT_QUERY"));

const querySchema = z.object({
  question: z.string().trim().min(2).max(2000),
  sessionId: z.string().uuid().optional(),
  documentIds: z.array(z.string().uuid()).max(20).optional(),
});

// POST /api/assistant/query
router.post("/query", async (req, res, next) => {
  try {
    const parsed = querySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Please provide a valid question (2–2000 characters).",
        errors: parsed.error.issues,
      });
      return;
    }

    const organizationId = req.organizationId!;
    const userId = req.user!.id;
    const { question, documentIds } = parsed.data;
    let sessionId = parsed.data.sessionId;

    if (sessionId) {
      const existing = await prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM "ChatSession"
        WHERE id = ${sessionId}
          AND "organizationId" = ${organizationId}
          AND "userId" = ${userId}
        LIMIT 1
      `;
      if (existing.length === 0) {
        res.status(404).json({
          success: false,
          message: "Chat session not found.",
        });
        return;
      }
    } else {
      sessionId = crypto.randomUUID();
      const title =
        question.length > 60 ? `${question.slice(0, 57)}...` : question;
      await prisma.$executeRaw`
        INSERT INTO "ChatSession" ("id", "organizationId", "userId", "title", "createdAt", "updatedAt")
        VALUES (${sessionId}, ${organizationId}, ${userId}, ${title}, NOW(), NOW())
      `;
    }

    const recentMessages = await prisma.$queryRaw<
      Array<{ role: "user" | "assistant"; content: string }>
    >`
      SELECT role, content
      FROM "ChatMessage"
      WHERE "sessionId" = ${sessionId}
      ORDER BY "createdAt" DESC
      LIMIT 6
    `;
    const history = [...recentMessages].reverse();

    const result = await assistantGraph.invoke({
      organizationId,
      question,
      documentIds: documentIds ?? [],
      history,
    });

    const userMsgId = crypto.randomUUID();
    const assistantMsgId = crypto.randomUUID();
    const citationsJson = JSON.stringify(result.citations ?? []);

    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        INSERT INTO "ChatMessage" ("id", "sessionId", "role", "content", "createdAt")
        VALUES (${userMsgId}, ${sessionId}, 'user', ${question}, NOW())
      `;

      await tx.$executeRaw`
        INSERT INTO "ChatMessage" ("id", "sessionId", "role", "content", "retrievalMode", "citations", "createdAt")
        VALUES (${assistantMsgId}, ${sessionId}, 'assistant', ${result.answer}, ${result.retrievalMode}, ${citationsJson}::jsonb, NOW())
      `;

      await tx.$executeRaw`
        UPDATE "ChatSession"
        SET "updatedAt" = NOW()
        WHERE id = ${sessionId}
      `;
    });

    await createAuditLog({
      organizationId,
      action: "ASSISTANT_QUERY",
      entityType: "CHAT_SESSION",
      entityId: sessionId,
      actorType: "USER",
      actorId: userId,
      description: `${req.user!.name} queried AI Document Assistant`,
      metadata: {
        sessionId,
        retrievalMode: result.retrievalMode,
        citationCount: result.citations?.length ?? 0,
      },
    });

    res.status(200).json({
      success: true,
      data: {
        sessionId,
        answer: result.answer,
        retrievalMode: result.retrievalMode,
        citations: result.citations ?? [],
      },
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/assistant/stream
// Streams grounded RAG responses progressively via Server-Sent Events (SSE).
router.post("/stream", async (req, res, next) => {
  try {
    const parsed = querySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Please provide a valid question (2–2000 characters).",
        errors: parsed.error.issues,
      });
      return;
    }

    const organizationId = req.organizationId!;
    const userId = req.user!.id;
    const { question, documentIds } = parsed.data;
    let sessionId = parsed.data.sessionId;

    if (sessionId) {
      const existing = await prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM "ChatSession"
        WHERE id = ${sessionId}
          AND "organizationId" = ${organizationId}
          AND "userId" = ${userId}
        LIMIT 1
      `;
      if (existing.length === 0) {
        res.status(404).json({
          success: false,
          message: "Chat session not found.",
        });
        return;
      }
    } else {
      sessionId = crypto.randomUUID();
      const title =
        question.length > 60 ? `${question.slice(0, 57)}...` : question;
      await prisma.$executeRaw`
        INSERT INTO "ChatSession" ("id", "organizationId", "userId", "title", "createdAt", "updatedAt")
        VALUES (${sessionId}, ${organizationId}, ${userId}, ${title}, NOW(), NOW())
      `;
    }

    const recentMessages = await prisma.$queryRaw<
      Array<{ role: "user" | "assistant"; content: string }>
    >`
      SELECT role, content
      FROM "ChatMessage"
      WHERE "sessionId" = ${sessionId}
      ORDER BY "createdAt" DESC
      LIMIT 6
    `;
    const history = [...recentMessages].reverse();

    // Switch to SSE stream
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const sendEvent = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const retrieved = await assistantRetrievalGraph.invoke({
        organizationId,
        question,
        documentIds: documentIds ?? [],
        history,
      });

      const citations = buildCitations(
        retrieved.vectorHits,
        retrieved.structuredContext,
      );

      sendEvent("meta", {
        sessionId,
        retrievalMode: retrieved.retrievalMode,
        citations,
      });

      const { answer } = await streamGroundedRagAnswer(
        {
          question,
          vectorHits: retrieved.vectorHits,
          structuredContext: retrieved.structuredContext,
          history,
        },
        (delta) => {
          sendEvent("delta", { delta });
        },
      );

      const userMsgId = crypto.randomUUID();
      const assistantMsgId = crypto.randomUUID();
      const citationsJson = JSON.stringify(citations);

      await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`
          INSERT INTO "ChatMessage" ("id", "sessionId", "role", "content", "createdAt")
          VALUES (${userMsgId}, ${sessionId}, 'user', ${question}, NOW())
        `;

        await tx.$executeRaw`
          INSERT INTO "ChatMessage" ("id", "sessionId", "role", "content", "retrievalMode", "citations", "createdAt")
          VALUES (${assistantMsgId}, ${sessionId}, 'assistant', ${answer}, ${retrieved.retrievalMode}, ${citationsJson}::jsonb, NOW())
        `;

        await tx.$executeRaw`
          UPDATE "ChatSession"
          SET "updatedAt" = NOW()
          WHERE id = ${sessionId}
        `;
      });

      await createAuditLog({
        organizationId,
        action: "ASSISTANT_QUERY",
        entityType: "CHAT_SESSION",
        entityId: sessionId,
        actorType: "USER",
        actorId: userId,
        description: `${req.user!.name} queried AI Document Assistant (streaming)`,
        metadata: {
          sessionId,
          retrievalMode: retrieved.retrievalMode,
          citationCount: citations.length,
        },
      });

      sendEvent("done", { sessionId });
    } catch (streamError) {
      sendEvent("error", {
        message:
          streamError instanceof Error
            ? streamError.message
            : "Streaming response failed.",
      });
    } finally {
      res.end();
    }
  } catch (error) {
    next(error);
  }
});

// GET /api/assistant/sessions
router.get("/sessions", async (req, res, next) => {
  try {
    const sessions = await prisma.$queryRaw<
      Array<{
        id: string;
        title: string;
        createdAt: Date;
        updatedAt: Date;
      }>
    >`
      SELECT id, title, "createdAt", "updatedAt"
      FROM "ChatSession"
      WHERE "organizationId" = ${req.organizationId!}
        AND "userId" = ${req.user!.id}
      ORDER BY "updatedAt" DESC
      LIMIT 30
    `;

    res.status(200).json({
      success: true,
      data: sessions,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/assistant/sessions/:id
router.get("/sessions/:id", async (req, res, next) => {
  try {
    const sessions = await prisma.$queryRaw<
      Array<{
        id: string;
        title: string;
        createdAt: Date;
        updatedAt: Date;
      }>
    >`
      SELECT id, title, "createdAt", "updatedAt"
      FROM "ChatSession"
      WHERE id = ${req.params.id}
        AND "organizationId" = ${req.organizationId!}
        AND "userId" = ${req.user!.id}
      LIMIT 1
    `;

    const session = sessions[0];
    if (!session) {
      res.status(404).json({
        success: false,
        message: "Chat session not found.",
      });
      return;
    }

    const messages = await prisma.$queryRaw<
      Array<{
        id: string;
        role: string;
        content: string;
        retrievalMode: string | null;
        citations: unknown;
        createdAt: Date;
      }>
    >`
      SELECT id, role, content, "retrievalMode", citations, "createdAt"
      FROM "ChatMessage"
      WHERE "sessionId" = ${session.id}
      ORDER BY "createdAt" ASC
    `;

    res.status(200).json({
      success: true,
      data: {
        ...session,
        messages,
      },
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/assistant/sessions/:id
router.delete("/sessions/:id", async (req, res, next) => {
  try {
    const deleted = await prisma.$executeRaw`
      DELETE FROM "ChatSession"
      WHERE id = ${req.params.id}
        AND "organizationId" = ${req.organizationId!}
        AND "userId" = ${req.user!.id}
    `;

    if (!deleted) {
      res.status(404).json({
        success: false,
        message: "Chat session not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Chat session deleted.",
    });
  } catch (error) {
    next(error);
  }
});

export default router;
