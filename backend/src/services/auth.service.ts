import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import { Prisma } from "@prisma/client";
import prisma from "../config/prisma.js";
import { createAuditLog } from "./audit.service.js";

const JWT_ACCESS_SECRET =
  process.env.JWT_ACCESS_SECRET || "dev-access-secret-change-in-production";
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "";
const googleClient = GOOGLE_CLIENT_ID ? new OAuth2Client(GOOGLE_CLIENT_ID) : null;
const ACCESS_TOKEN_EXPIRES_IN = "15m";
const REFRESH_TOKEN_TTL_DAYS = 7;

const DEMO_BLOCKED_PERMISSIONS = new Set([
  "DOCUMENT_DELETE",
  "PO_DELETE",
  "USER_MANAGE",
]);

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: string;
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  isDemo: boolean;
  permissions: string[];
}

export class AuthError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 401,
    public readonly code: string = "AUTH_ERROR",
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function slugifyOrgName(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || "organization";
}

function signAccessToken(user: AuthenticatedUser): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      organizationId: user.organizationId,
      organizationName: user.organizationName,
      organizationSlug: user.organizationSlug,
      isDemo: user.isDemo,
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
    organizationId: string;
    organizationName: string;
    organizationSlug: string;
    isDemo?: boolean;
    permissions: string[];
  };

  return {
    id: payload.sub,
    email: payload.email,
    name: payload.name,
    role: payload.role,
    organizationId: payload.organizationId,
    organizationName: payload.organizationName,
    organizationSlug: payload.organizationSlug,
    isDemo: Boolean(payload.isDemo),
    permissions: Array.isArray(payload.permissions) ? payload.permissions : [],
  };
}

const MEMBERSHIP_INCLUDE = {
  organization: true,
  role: {
    include: {
      permissions: {
        include: {
          permission: true,
        },
      },
    },
  },
} as const;

type UserWithMembership = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  memberships: Array<{
    organization: {
      id: string;
      name: string;
      slug: string;
      isActive: boolean;
      isDemo: boolean;
    };
    role: {
      name: string;
      permissions: Array<{ permission: { name: string } }>;
    };
  }>;
};

function mapUserToAuthPayload(
  user: UserWithMembership,
  stripDemoDestructive = false,
): AuthenticatedUser {
  const membership = user.memberships[0];
  if (!membership) {
    throw new AuthError(
      "User does not belong to any organization.",
      403,
      "NO_ORGANIZATION",
    );
  }

  if (!membership.organization.isActive) {
    throw new AuthError(
      "Your organization is currently inactive.",
      403,
      "ORGANIZATION_INACTIVE",
    );
  }

  let permissions = membership.role.permissions.map((rp) => rp.permission.name);
  if (stripDemoDestructive || membership.organization.isDemo) {
    // Public demo sandbox never exposes destructive or admin-management permissions
    if (stripDemoDestructive) {
      permissions = permissions.filter((p) => !DEMO_BLOCKED_PERMISSIONS.has(p));
    }
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: membership.role.name,
    organizationId: membership.organization.id,
    organizationName: membership.organization.name,
    organizationSlug: membership.organization.slug,
    isDemo: membership.organization.isDemo,
    permissions,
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

export async function registerOrganization(input: {
  organizationName: string;
  adminName: string;
  email: string;
  password: string;
}) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const orgName = input.organizationName.trim();
  const adminName = input.adminName.trim();

  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });
  if (existingUser) {
    throw new AuthError(
      "An account with this email already exists.",
      409,
      "EMAIL_EXISTS",
    );
  }

  const adminRole = await prisma.role.findUnique({
    where: { name: "ADMIN" },
    include: {
      permissions: {
        include: { permission: true },
      },
    },
  });

  if (!adminRole) {
    throw new AuthError(
      "ADMIN role is not configured. Please run database seed.",
      500,
      "ROLE_NOT_FOUND",
    );
  }

  let slug = slugifyOrgName(orgName);
  const existingSlug = await prisma.organization.findUnique({
    where: { slug },
    select: { id: true },
  });
  if (existingSlug) {
    slug = `${slug}-${crypto.randomBytes(2).toString("hex")}`;
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  const { user, org } = await prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: {
        name: adminName,
        email: normalizedEmail,
        passwordHash,
        isActive: true,
      },
    });

    const createdOrg = await tx.organization.create({
      data: {
        name: orgName,
        slug,
        isActive: true,
        isDemo: false,
        adminUserId: createdUser.id,
      },
    });

    await tx.organizationMember.create({
      data: {
        userId: createdUser.id,
        organizationId: createdOrg.id,
        roleId: adminRole.id,
      },
    });

    await tx.auditLog.create({
      data: {
        organizationId: createdOrg.id,
        action: "ORGANIZATION_CREATED",
        entityType: "ORGANIZATION",
        entityId: createdOrg.id,
        actorType: "USER",
        actorId: createdUser.id,
        description: `${createdUser.name} created organization ${createdOrg.name}`,
        metadata: {
          organizationName: createdOrg.name,
          slug: createdOrg.slug,
        } as Prisma.InputJsonValue,
      },
    });

    return { user: createdUser, org: createdOrg };
  });

  const authUser: AuthenticatedUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: adminRole.name,
    organizationId: org.id,
    organizationName: org.name,
    organizationSlug: org.slug,
    isDemo: false,
    permissions: adminRole.permissions.map((rp) => rp.permission.name),
  };

  const accessToken = signAccessToken(authUser);
  const refreshToken = await createRefreshTokenRecord(user.id);

  return {
    accessToken,
    refreshToken,
    user: authUser,
  };
}

export async function loginUser(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: {
      memberships: {
        include: MEMBERSHIP_INCLUDE,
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

  if (!user.passwordHash) {
    throw new AuthError(
      "This account uses Google Sign-In. Please continue with Google.",
      401,
      "GOOGLE_ACCOUNT_ONLY",
    );
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    throw new AuthError("Invalid email or password.", 401, "INVALID_CREDENTIALS");
  }

  const authUser = mapUserToAuthPayload(user, false);
  const accessToken = signAccessToken(authUser);
  const refreshToken = await createRefreshTokenRecord(user.id);

  await createAuditLog({
    organizationId: authUser.organizationId,
    action: "USER_LOGIN",
    entityType: "USER",
    entityId: user.id,
    actorType: "USER",
    actorId: user.id,
    description: `${user.name} logged in (${authUser.role})`,
    metadata: { email: user.email, role: authUser.role },
  });

  return {
    accessToken,
    refreshToken,
    user: authUser,
  };
}

export async function loginWithGoogle(input: {
  idToken: string;
  organizationName?: string;
}) {
  if (!googleClient || !GOOGLE_CLIENT_ID) {
    throw new AuthError(
      "Google Sign-In is not configured on the server (missing GOOGLE_CLIENT_ID).",
      503,
      "GOOGLE_AUTH_NOT_CONFIGURED",
    );
  }

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: input.idToken,
      audience: GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch {
    throw new AuthError(
      "Invalid or expired Google credential.",
      401,
      "INVALID_GOOGLE_TOKEN",
    );
  }

  if (!payload?.sub || !payload.email || !payload.email_verified) {
    throw new AuthError(
      "Google account email is missing or not verified.",
      401,
      "GOOGLE_EMAIL_UNVERIFIED",
    );
  }

  const normalizedEmail = payload.email.trim().toLowerCase();
  const displayName =
    payload.name?.trim() || normalizedEmail.split("@")[0] || "Google User";
  const avatarUrl = payload.picture ?? null;

  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [{ googleId: payload.sub }, { email: normalizedEmail }],
    },
    include: {
      memberships: {
        include: MEMBERSHIP_INCLUDE,
      },
    },
  });

  if (existingUser) {
    if (!existingUser.isActive) {
      throw new AuthError(
        "Your account has been deactivated. Please contact an administrator.",
        403,
        "ACCOUNT_DISABLED",
      );
    }

    if (!existingUser.googleId || existingUser.avatarUrl !== avatarUrl) {
      await prisma.user.update({
        where: { id: existingUser.id },
        data: {
          googleId: existingUser.googleId ?? payload.sub,
          avatarUrl,
        },
      });
    }

    const stripDemo = existingUser.memberships[0]?.organization.isDemo ?? false;
    const authUser = mapUserToAuthPayload(existingUser, stripDemo);
    const accessToken = signAccessToken(authUser);
    const refreshToken = await createRefreshTokenRecord(existingUser.id);

    await createAuditLog({
      organizationId: authUser.organizationId,
      action: "USER_LOGIN",
      entityType: "USER",
      entityId: existingUser.id,
      actorType: "USER",
      actorId: existingUser.id,
      description: `${existingUser.name} logged in with Google (${authUser.role})`,
      metadata: {
        email: existingUser.email,
        role: authUser.role,
        provider: "google",
      },
    });

    return {
      accessToken,
      refreshToken,
      user: authUser,
    };
  }

  const orgName = input.organizationName?.trim();
  if (!orgName) {
    throw new AuthError(
      "No account found for this Google email. Please enter an organization name to create your workspace.",
      404,
      "ORGANIZATION_REQUIRED",
      {
        email: normalizedEmail,
        name: displayName,
      },
    );
  }

  const adminRole = await prisma.role.findUnique({
    where: { name: "ADMIN" },
    include: {
      permissions: {
        include: { permission: true },
      },
    },
  });

  if (!adminRole) {
    throw new AuthError(
      "ADMIN role is not configured. Please run database seed.",
      500,
      "ROLE_NOT_FOUND",
    );
  }

  let slug = slugifyOrgName(orgName);
  const existingSlug = await prisma.organization.findUnique({
    where: { slug },
    select: { id: true },
  });
  if (existingSlug) {
    slug = `${slug}-${crypto.randomBytes(2).toString("hex")}`;
  }

  const { user, org } = await prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: {
        name: displayName,
        email: normalizedEmail,
        googleId: payload.sub,
        avatarUrl,
        passwordHash: null,
        isActive: true,
      },
    });

    const createdOrg = await tx.organization.create({
      data: {
        name: orgName,
        slug,
        isActive: true,
        isDemo: false,
        adminUserId: createdUser.id,
      },
    });

    await tx.organizationMember.create({
      data: {
        userId: createdUser.id,
        organizationId: createdOrg.id,
        roleId: adminRole.id,
      },
    });

    await tx.auditLog.create({
      data: {
        organizationId: createdOrg.id,
        action: "ORGANIZATION_CREATED",
        entityType: "ORGANIZATION",
        entityId: createdOrg.id,
        actorType: "USER",
        actorId: createdUser.id,
        description: `${createdUser.name} created organization ${createdOrg.name} via Google Sign-In`,
        metadata: {
          organizationName: createdOrg.name,
          slug: createdOrg.slug,
          provider: "google",
        } as Prisma.InputJsonValue,
      },
    });

    return { user: createdUser, org: createdOrg };
  });

  const authUser: AuthenticatedUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: adminRole.name,
    organizationId: org.id,
    organizationName: org.name,
    organizationSlug: org.slug,
    isDemo: false,
    permissions: adminRole.permissions.map((rp) => rp.permission.name),
  };

  const accessToken = signAccessToken(authUser);
  const refreshToken = await createRefreshTokenRecord(user.id);

  return {
    accessToken,
    refreshToken,
    user: authUser,
  };
}

export async function demoLogin(
  roleName: "FINANCE_MANAGER" | "REVIEWER" | "AUDITOR" = "FINANCE_MANAGER",
) {
  const demoOrg = await prisma.organization.findFirst({
    where: { isDemo: true, isActive: true },
    select: { id: true },
  });

  if (!demoOrg) {
    throw new AuthError(
      "Demo sandbox organization is not available.",
      404,
      "DEMO_UNAVAILABLE",
    );
  }

  const membership = await prisma.organizationMember.findFirst({
    where: {
      organizationId: demoOrg.id,
      role: { name: roleName },
      user: { isActive: true },
    },
    include: {
      user: {
        include: {
          memberships: {
            include: MEMBERSHIP_INCLUDE,
          },
        },
      },
    },
  });

  if (!membership) {
    throw new AuthError(
      `Demo account for role ${roleName} not found.`,
      404,
      "DEMO_ROLE_MISSING",
    );
  }

  // Always strip destructive/admin-management permissions in 1-click public demo
  const authUser = mapUserToAuthPayload(membership.user, true);
  const accessToken = signAccessToken(authUser);
  const refreshToken = await createRefreshTokenRecord(membership.user.id);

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
          memberships: {
            include: MEMBERSHIP_INCLUDE,
          },
        },
      },
    },
  });

  if (!existing || existing.revokedAt !== null) {
    throw new AuthError(
      "Refresh token is invalid or revoked.",
      401,
      "INVALID_REFRESH",
    );
  }

  if (existing.expiresAt <= new Date()) {
    throw new AuthError(
      "Refresh token has expired. Please log in again.",
      401,
      "REFRESH_EXPIRED",
    );
  }

  if (!existing.user.isActive) {
    throw new AuthError("Account is deactivated.", 403, "ACCOUNT_DISABLED");
  }

  await prisma.refreshToken.update({
    where: { id: existing.id },
    data: { revokedAt: new Date() },
  });

  const stripDemo = existing.user.memberships[0]?.organization.isDemo ?? false;
  const authUser = mapUserToAuthPayload(existing.user, stripDemo);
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
      memberships: {
        include: MEMBERSHIP_INCLUDE,
      },
    },
  });

  if (!user || !user.isActive) {
    throw new AuthError("User not found or inactive.", 401, "USER_NOT_FOUND");
  }

  const stripDemo = user.memberships[0]?.organization.isDemo ?? false;
  return mapUserToAuthPayload(user, stripDemo);
}
