import { Router } from "express";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import prisma from "../config/prisma.js";
import {
  requireAuth,
  requirePermission,
} from "../middleware/auth.middleware.js";
import { createAuditLog } from "../services/audit.service.js";

const router = Router();

const createUserSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(255),
  password: z.string().min(6).max(100),
  roleId: z.string().uuid(),
  isActive: z.boolean().optional().default(true),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  roleId: z.string().uuid().optional(),
  isActive: z.boolean().optional(),
});

// GET /api/users/reviewers — active users who can decide reviews (for assignment dropdown)
router.get(
  "/reviewers",
  requireAuth,
  requirePermission("REVIEW_ASSIGN", "USER_MANAGE"),
  async (_req, res, next) => {
    try {
      const reviewers = await prisma.user.findMany({
        where: {
          isActive: true,
          role: {
            permissions: {
              some: {
                permission: {
                  name: "REVIEW_DECIDE",
                },
              },
            },
          },
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: { select: { id: true, name: true } },
        },
        orderBy: { name: "asc" },
      });

      res.status(200).json({ success: true, data: reviewers });
    } catch (error) {
      next(error);
    }
  },
);

// GET /api/users/roles — list all roles & permissions
router.get(
  "/roles",
  requireAuth,
  requirePermission("USER_MANAGE"),
  async (_req, res, next) => {
    try {
      const roles = await prisma.role.findMany({
        include: {
          permissions: {
            include: { permission: true },
          },
          _count: { select: { users: true } },
        },
        orderBy: { name: "asc" },
      });

      res.status(200).json({
        success: true,
        data: roles.map((r) => ({
          id: r.id,
          name: r.name,
          description: r.description,
          userCount: r._count.users,
          permissions: r.permissions.map((p) => p.permission.name),
        })),
      });
    } catch (error) {
      next(error);
    }
  },
);

// GET /api/users — list all users
router.get(
  "/",
  requireAuth,
  requirePermission("USER_MANAGE"),
  async (_req, res, next) => {
    try {
      const users = await prisma.user.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          isActive: true,
          roleId: true,
          role: { select: { id: true, name: true } },
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { createdAt: "desc" },
      });

      res.status(200).json({ success: true, data: users });
    } catch (error) {
      next(error);
    }
  },
);

// POST /api/users — create a new user
router.post(
  "/",
  requireAuth,
  requirePermission("USER_MANAGE"),
  async (req, res, next) => {
    try {
      const parsed = createUserSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          message: "Invalid user input.",
          errors: parsed.error.issues,
        });
        return;
      }

      const role = await prisma.role.findUnique({
        where: { id: parsed.data.roleId },
      });
      if (!role) {
        res.status(400).json({ success: false, message: "Role not found." });
        return;
      }

      const passwordHash = await bcrypt.hash(parsed.data.password, 10);

      const user = await prisma.user.create({
        data: {
          name: parsed.data.name,
          email: parsed.data.email.toLowerCase(),
          passwordHash,
          roleId: parsed.data.roleId,
          isActive: parsed.data.isActive,
        },
        select: {
          id: true,
          name: true,
          email: true,
          isActive: true,
          roleId: true,
          role: { select: { id: true, name: true } },
          createdAt: true,
        },
      });

      await createAuditLog({
        action: "USER_CREATED",
        entityType: "USER",
        entityId: user.id,
        actorType: "USER",
        actorId: req.user!.id,
        description: `${req.user!.name} created user ${user.name} (${role.name})`,
        metadata: { email: user.email, role: role.name },
      });

      res.status(201).json({ success: true, data: user });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        res.status(409).json({
          success: false,
          message: "A user with this email already exists.",
        });
        return;
      }
      next(error);
    }
  },
);

// PATCH /api/users/:id — update user name, role, or active status
router.patch(
  "/:id",
  requireAuth,
  requirePermission("USER_MANAGE"),
  async (req, res, next) => {
    try {
      const parsed = updateUserSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          message: "Invalid user update input.",
          errors: parsed.error.issues,
        });
        return;
      }

      if (req.params.id === req.user!.id && parsed.data.isActive === false) {
        res.status(400).json({
          success: false,
          message: "You cannot deactivate your own account.",
        });
        return;
      }

      const existing = await prisma.user.findUnique({
        where: { id: req.params.id },
      });
      if (!existing) {
        res.status(404).json({ success: false, message: "User not found." });
        return;
      }

      const updated = await prisma.user.update({
        where: { id: req.params.id },
        data: parsed.data,
        select: {
          id: true,
          name: true,
          email: true,
          isActive: true,
          roleId: true,
          role: { select: { id: true, name: true } },
          createdAt: true,
          updatedAt: true,
        },
      });

      if (parsed.data.isActive === false) {
        await prisma.refreshToken.updateMany({
          where: { userId: updated.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      await createAuditLog({
        action: "USER_UPDATED",
        entityType: "USER",
        entityId: updated.id,
        actorType: "USER",
        actorId: req.user!.id,
        description: `${req.user!.name} updated user ${updated.name} (${updated.role.name}, active=${updated.isActive})`,
        metadata: parsed.data,
      });

      res.status(200).json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  },
);

export default router;
