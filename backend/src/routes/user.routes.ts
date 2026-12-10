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

// GET /api/users/reviewers — active users in the organization who can decide reviews
router.get(
  "/reviewers",
  requireAuth,
  requirePermission("REVIEW_ASSIGN", "USER_MANAGE"),
  async (req, res, next) => {
    try {
      const memberships = await prisma.organizationMember.findMany({
        where: {
          organizationId: req.organizationId!,
          user: { isActive: true },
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
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          role: { select: { id: true, name: true } },
        },
        orderBy: { user: { name: "asc" } },
      });

      res.status(200).json({
        success: true,
        data: memberships.map((m) => ({
          id: m.user.id,
          name: m.user.name,
          email: m.user.email,
          role: m.role,
        })),
      });
    } catch (error) {
      next(error);
    }
  },
);

// GET /api/users/roles — list all roles & permissions with org member counts
router.get(
  "/roles",
  requireAuth,
  requirePermission("USER_MANAGE"),
  async (req, res, next) => {
    try {
      const roles = await prisma.role.findMany({
        include: {
          permissions: {
            include: { permission: true },
          },
          _count: {
            select: {
              members: {
                where: { organizationId: req.organizationId! },
              },
            },
          },
        },
        orderBy: { name: "asc" },
      });

      res.status(200).json({
        success: true,
        data: roles.map((r) => ({
          id: r.id,
          name: r.name,
          description: r.description,
          userCount: r._count.members,
          permissions: r.permissions.map((p) => p.permission.name),
        })),
      });
    } catch (error) {
      next(error);
    }
  },
);

// GET /api/users — list all users in the current organization
router.get(
  "/",
  requireAuth,
  requirePermission("USER_MANAGE"),
  async (req, res, next) => {
    try {
      const memberships = await prisma.organizationMember.findMany({
        where: { organizationId: req.organizationId! },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              isActive: true,
              createdAt: true,
              updatedAt: true,
            },
          },
          role: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      res.status(200).json({
        success: true,
        data: memberships.map((m) => ({
          id: m.user.id,
          name: m.user.name,
          email: m.user.email,
          isActive: m.user.isActive,
          roleId: m.roleId,
          role: m.role,
          createdAt: m.user.createdAt,
          updatedAt: m.user.updatedAt,
        })),
      });
    } catch (error) {
      next(error);
    }
  },
);

// POST /api/users — create a new employee in the current organization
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

      if (role.name === "ADMIN") {
        res.status(403).json({
          success: false,
          message: "Each organization can have only one Admin account.",
        });
        return;
      }

      const passwordHash = await bcrypt.hash(parsed.data.password, 10);

      const created = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            name: parsed.data.name,
            email: parsed.data.email.toLowerCase(),
            passwordHash,
            isActive: parsed.data.isActive,
          },
          select: {
            id: true,
            name: true,
            email: true,
            isActive: true,
            createdAt: true,
          },
        });

        await tx.organizationMember.create({
          data: {
            userId: user.id,
            organizationId: req.organizationId!,
            roleId: role.id,
          },
        });

        return {
          ...user,
          roleId: role.id,
          role: { id: role.id, name: role.name },
        };
      });

      await createAuditLog({
        organizationId: req.organizationId!,
        action: "USER_CREATED",
        entityType: "USER",
        entityId: created.id,
        actorType: "USER",
        actorId: req.user!.id,
        description: `${req.user!.name} created user ${created.name} (${role.name})`,
        metadata: { email: created.email, role: role.name },
      });

      res.status(201).json({ success: true, data: created });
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

// PATCH /api/users/:id — update organization member name, role, or active status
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

      const existingMembership = await prisma.organizationMember.findFirst({
        where: {
          userId: req.params.id,
          organizationId: req.organizationId!,
        },
        include: {
          user: true,
          role: true,
        },
      });
      if (!existingMembership) {
        res.status(404).json({ success: false, message: "User not found." });
        return;
      }

      if (parsed.data.roleId) {
        const targetRole = await prisma.role.findUnique({
          where: { id: parsed.data.roleId },
        });
        if (!targetRole) {
          res.status(400).json({ success: false, message: "Role not found." });
          return;
        }
        if (
          targetRole.name === "ADMIN" &&
          existingMembership.role.name !== "ADMIN"
        ) {
          res.status(403).json({
            success: false,
            message: "Each organization can have only one Admin account.",
          });
          return;
        }
        if (
          existingMembership.role.name === "ADMIN" &&
          targetRole.name !== "ADMIN"
        ) {
          res.status(400).json({
            success: false,
            message: "Cannot remove the Admin role from the organization's Admin.",
          });
          return;
        }
      }

      const updated = await prisma.$transaction(async (tx) => {
        const updatedUser = await tx.user.update({
          where: { id: req.params.id },
          data: {
            ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
            ...(parsed.data.isActive !== undefined
              ? { isActive: parsed.data.isActive }
              : {}),
          },
          select: {
            id: true,
            name: true,
            email: true,
            isActive: true,
            createdAt: true,
            updatedAt: true,
          },
        });

        const updatedMembership = parsed.data.roleId
          ? await tx.organizationMember.update({
              where: { id: existingMembership.id },
              data: { roleId: parsed.data.roleId },
              include: { role: { select: { id: true, name: true } } },
            })
          : { roleId: existingMembership.roleId, role: existingMembership.role };

        return {
          ...updatedUser,
          roleId: updatedMembership.roleId,
          role: { id: updatedMembership.role.id, name: updatedMembership.role.name },
        };
      });

      if (parsed.data.isActive === false) {
        await prisma.refreshToken.updateMany({
          where: { userId: updated.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      await createAuditLog({
        organizationId: req.organizationId!,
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
