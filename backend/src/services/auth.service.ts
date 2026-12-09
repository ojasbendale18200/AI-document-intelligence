import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import prisma from "../config/prisma.js";
import { createAuditLog } from "./audit.service.js";

const JWT_ACCESS_SECRET =
  process.env.JWT_ACCESS_SECRET || "dev-access-secret-change-in-production";
const ACCESS_TOKEN_EXPIRES_IN = "15m";
const REFRESH_TOKEN_TTL_DAYS = 7;

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: string;
  permissions: string[];
}

export class AuthError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 401,
    public readonly code: string = "AUTH_ERROR",
  ) {
    super(message);
    this.name = "AuthError";
  }
}

function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function signAccessToken(user: AuthenticatedUser): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      permissions: user.permissions,
    },
    JWT_ACCESS_SECRET,
    { expiresIn: ACCESS_TOKEN_EXPIRES_IN },
  );
}

export function verifyAccessToken(token: string): AuthenticatedUser {
  const payload = jwt.verify(token, JWT_ACCESS_SECRET) as {
    sub: string;
    email: string;
    name: string;
    role: string;
    permissions: string[];
  };

  return {
    id: payload.sub,
    email: payload.email,
    name: payload.name,
    role: payload.role,
    permissions: Array.isArray(payload.permissions) ? payload.permissions : [],
  };
}

function mapUserToAuthPayload(user: {
  id: string;
  name: string;
  email: string;
  role: {
    name: string;
    permissions: Array<{ permission: { name: string } }>;
  };
}): AuthenticatedUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role.name,
    permissions: user.role.permissions.map((rp) => rp.permission.name),
  };
}

async function createRefreshTokenRecord(userId: string): Promise<string> {
  const rawToken = crypto.randomBytes(48).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_TTL_DAYS);

  await prisma.refreshToken.create({
    data: {
      tokenHash,
      userId,
      expiresAt,
    },
  });

  return rawToken;
}

export async function loginUser(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: {
      role: {
        include: {
          permissions: {
            include: {
              permission: true,
            },
          },
        },
      },
    },
  });

  if (!user) {
    throw new AuthError("Invalid email or password.", 401, "INVALID_CREDENTIALS");
  }

  if (!user.isActive) {
    throw new AuthError(
      "Your account has been deactivated. Please contact an administrator.",
      403,
      "ACCOUNT_DISABLED",
    );
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    throw new AuthError("Invalid email or password.", 401, "INVALID_CREDENTIALS");
  }

  const authUser = mapUserToAuthPayload(user);
  const accessToken = signAccessToken(authUser);
  const refreshToken = await createRefreshTokenRecord(user.id);

  await createAuditLog({
    action: "USER_LOGIN",
    entityType: "USER",
    entityId: user.id,
    actorType: "USER",
    actorId: user.id,
    description: `${user.name} logged in (${user.role.name})`,
    metadata: { email: user.email, role: user.role.name },
  });

  return {
    accessToken,
    refreshToken,
    user: authUser,
  };
}

export async function refreshUserSession(rawRefreshToken: string) {
  const tokenHash = hashToken(rawRefreshToken);

  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          role: {
            include: {
              permissions: {
                include: {
                  permission: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!existing || existing.revokedAt !== null) {
    throw new AuthError("Refresh token is invalid or revoked.", 401, "INVALID_REFRESH");
  }

  if (existing.expiresAt <= new Date()) {
    throw new AuthError("Refresh token has expired. Please log in again.", 401, "REFRESH_EXPIRED");
  }

  if (!existing.user.isActive) {
    throw new AuthError("Account is deactivated.", 403, "ACCOUNT_DISABLED");
  }

  // Rotate refresh token
  await prisma.refreshToken.update({
    where: { id: existing.id },
    data: { revokedAt: new Date() },
  });

  const authUser = mapUserToAuthPayload(existing.user);
  const accessToken = signAccessToken(authUser);
  const refreshToken = await createRefreshTokenRecord(existing.user.id);

  return {
    accessToken,
    refreshToken,
    user: authUser,
  };
}

export async function logoutUser(rawRefreshToken: string | undefined) {
  if (!rawRefreshToken) return;
  const tokenHash = hashToken(rawRefreshToken);
  await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function getUserProfile(userId: string): Promise<AuthenticatedUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      role: {
        include: {
          permissions: {
            include: {
              permission: true,
            },
          },
        },
      },
    },
  });

  if (!user || !user.isActive) {
    throw new AuthError("User not found or inactive.", 401, "USER_NOT_FOUND");
  }

  return mapUserToAuthPayload(user);
}
