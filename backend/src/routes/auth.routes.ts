import { Router } from "express";
import { z } from "zod";
import {
  AuthError,
  demoLogin,
  getUserProfile,
  loginUser,
  loginWithGoogle,
  logoutUser,
  refreshUserSession,
  registerOrganization,
} from "../services/auth.service.js";
import { requireAuth } from "../middleware/auth.middleware.js";

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const registerOrgSchema = z.object({
  organizationName: z.string().trim().min(2).max(120),
  adminName: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(255),
  password: z.string().min(6).max(100),
});

const demoLoginSchema = z.object({
  role: z
    .enum(["FINANCE_MANAGER", "REVIEWER", "AUDITOR"])
    .default("FINANCE_MANAGER"),
});

const googleLoginSchema = z.object({
  idToken: z.string().min(10),
  organizationName: z.string().trim().min(2).max(120).optional(),
});

const REFRESH_COOKIE_NAME = "refreshToken";

const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: "/",
};

// POST /api/auth/register-org
router.post("/register-org", async (req, res, next) => {
  try {
    const parsed = registerOrgSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Please provide valid organization, name, email, and password (min 6 chars).",
        errors: parsed.error.issues,
      });
      return;
    }

    const result = await registerOrganization(parsed.data);

    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, REFRESH_COOKIE_OPTIONS);

    res.status(201).json({
      success: true,
      data: {
        accessToken: result.accessToken,
        user: result.user,
      },
    });
  } catch (error) {
    if (error instanceof AuthError) {
      res.status(error.statusCode).json({
        success: false,
        code: error.code,
        message: error.message,
      });
      return;
    }
    next(error);
  }
});

// POST /api/auth/demo-login
router.post("/demo-login", async (req, res, next) => {
  try {
    const parsed = demoLoginSchema.safeParse(req.body ?? {});
    const role = parsed.success ? parsed.data.role : "FINANCE_MANAGER";

    const result = await demoLogin(role);

    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, REFRESH_COOKIE_OPTIONS);

    res.status(200).json({
      success: true,
      data: {
        accessToken: result.accessToken,
        user: result.user,
      },
    });
  } catch (error) {
    if (error instanceof AuthError) {
      res.status(error.statusCode).json({
        success: false,
        code: error.code,
        message: error.message,
      });
      return;
    }
    next(error);
  }
});

// POST /api/auth/google
router.post("/google", async (req, res, next) => {
  try {
    const parsed = googleLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Please provide a valid Google credential.",
        errors: parsed.error.issues,
      });
      return;
    }

    const result = await loginWithGoogle(parsed.data);

    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, REFRESH_COOKIE_OPTIONS);

    res.status(200).json({
      success: true,
      data: {
        accessToken: result.accessToken,
        user: result.user,
      },
    });
  } catch (error) {
    if (error instanceof AuthError) {
      res.status(error.statusCode).json({
        success: false,
        code: error.code,
        message: error.message,
        ...(error.details ? { data: error.details } : {}),
      });
      return;
    }
    next(error);
  }
});

// POST /api/auth/login
router.post("/login", async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Please provide a valid email and password.",
      });
      return;
    }

    const result = await loginUser(parsed.data.email, parsed.data.password);

    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, REFRESH_COOKIE_OPTIONS);

    res.status(200).json({
      success: true,
      data: {
        accessToken: result.accessToken,
        user: result.user,
      },
    });
  } catch (error) {
    if (error instanceof AuthError) {
      res.status(error.statusCode).json({
        success: false,
        code: error.code,
        message: error.message,
      });
      return;
    }
    next(error);
  }
});

// POST /api/auth/refresh
router.post("/refresh", async (req, res, next) => {
  try {
    const rawRefreshToken =
      req.cookies?.[REFRESH_COOKIE_NAME] ||
      (typeof req.body?.refreshToken === "string"
        ? req.body.refreshToken
        : undefined);

    if (!rawRefreshToken) {
      res.status(401).json({
        success: false,
        code: "NO_REFRESH_TOKEN",
        message: "No refresh token provided.",
      });
      return;
    }

    const result = await refreshUserSession(rawRefreshToken);

    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, REFRESH_COOKIE_OPTIONS);

    res.status(200).json({
      success: true,
      data: {
        accessToken: result.accessToken,
        user: result.user,
      },
    });
  } catch (error) {
    if (error instanceof AuthError) {
      res.clearCookie(REFRESH_COOKIE_NAME, { path: "/" });
      res.status(error.statusCode).json({
        success: false,
        code: error.code,
        message: error.message,
      });
      return;
    }
    next(error);
  }
});

// POST /api/auth/logout
router.post("/logout", async (req, res, next) => {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    await logoutUser(rawRefreshToken);
    res.clearCookie(REFRESH_COOKIE_NAME, { path: "/" });
    res.status(200).json({
      success: true,
      message: "Logged out successfully.",
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/auth/me
router.get("/me", requireAuth, async (req, res, next) => {
  try {
    const profile = await getUserProfile(req.user!.id);
    res.status(200).json({
      success: true,
      data: profile,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      res.status(error.statusCode).json({
        success: false,
        code: error.code,
        message: error.message,
      });
      return;
    }
    next(error);
  }
});

export default router;
