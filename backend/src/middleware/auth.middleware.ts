import type { NextFunction, Request, RequestHandler, Response } from "express";
import {
  type AuthenticatedUser,
  verifyAccessToken,
} from "../services/auth.service.js";
import { createAuditLog } from "../services/audit.service.js";

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      organizationId?: string;
    }
  }
}

export const requireAuth: RequestHandler<any> = (
  req: Request<any>,
  res: Response,
  next: NextFunction,
) => {
  const authHeader = req.headers.authorization;
  const queryToken =
    typeof req.query.token === "string" ? req.query.token : undefined;

  const bearerToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : undefined;

  const token = bearerToken || queryToken;

  if (!token) {
    res.status(401).json({
      success: false,
      code: "UNAUTHORIZED",
      message: "Authentication required. Please log in.",
    });
    return;
  }

  try {
    const user = verifyAccessToken(token);
    if (!user.organizationId) {
      res.status(403).json({
        success: false,
        code: "NO_ORGANIZATION",
        message: "No organization membership associated with this account.",
      });
      return;
    }
    req.user = user;
    req.organizationId = user.organizationId;
    next();
  } catch {
    res.status(401).json({
      success: false,
      code: "TOKEN_INVALID",
      message: "Session expired or invalid token.",
    });
  }
};

export function requirePermission(
  ...requiredPermissions: string[]
): RequestHandler<any> {
  return async (req: Request<any>, res: Response, next: NextFunction) => {
    if (!req.user || !req.organizationId) {
      res.status(401).json({
        success: false,
        code: "UNAUTHORIZED",
        message: "Authentication required.",
      });
      return;
    }

    const userPermissions = new Set(req.user.permissions);
    const hasPermission = requiredPermissions.some((p) =>
      userPermissions.has(p),
    );

    if (!hasPermission) {
      try {
        await createAuditLog({
          organizationId: req.organizationId,
          action: "AUTHORIZATION_DENIED",
          entityType: "SECURITY",
          actorType: "USER",
          actorId: req.user.id,
          description: `${req.user.name} (${req.user.role}) denied access to ${req.method} ${req.originalUrl}`,
          metadata: {
            requiredPermissions,
            userRole: req.user.role,
            method: req.method,
            path: req.originalUrl,
          },
        });
      } catch (logErr) {
        console.error("Failed to log AUTHORIZATION_DENIED:", logErr);
      }

      res.status(403).json({
        success: false,
        code: "FORBIDDEN",
        message: req.user.isDemo
          ? "This action is disabled in the public demo sandbox. Register your own organization to test full permissions."
          : `You do not have permission to perform this action (requires: ${requiredPermissions.join(" or ")}).`,
      });
      return;
    }

    next();
  };
}
