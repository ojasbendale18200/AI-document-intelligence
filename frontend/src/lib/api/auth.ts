import { apiFetch, getApiBaseUrl, setAccessToken } from "./client";
import type { AuthUser } from "@/src/types/auth";

export async function login(
  email: string,
  password: string
): Promise<{ accessToken: string; user: AuthUser }> {
  const res = await fetch(`${getApiBaseUrl()}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ email, password }),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Invalid email or password.");
  }

  setAccessToken(json.data.accessToken);
  return json.data;
}

export async function registerOrganization(input: {
  organizationName: string;
  adminName: string;
  email: string;
  password: string;
}): Promise<{ accessToken: string; user: AuthUser }> {
  const res = await fetch(`${getApiBaseUrl()}/api/auth/register-org`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(input),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Failed to register organization.");
  }

  setAccessToken(json.data.accessToken);
  return json.data;
}

export async function demoLogin(
  role: "FINANCE_MANAGER" | "REVIEWER" | "AUDITOR" = "FINANCE_MANAGER"
): Promise<{ accessToken: string; user: AuthUser }> {
  const res = await fetch(`${getApiBaseUrl()}/api/auth/demo-login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ role }),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Demo login failed.");
  }

  setAccessToken(json.data.accessToken);
  return json.data;
}

export class GoogleOrganizationRequiredError extends Error {
  constructor(
    message: string,
    public readonly email: string,
    public readonly name: string
  ) {
    super(message);
    this.name = "GoogleOrganizationRequiredError";
  }
}

export async function loginWithGoogle(
  idToken: string,
  organizationName?: string
): Promise<{ accessToken: string; user: AuthUser }> {
  const res = await fetch(`${getApiBaseUrl()}/api/auth/google`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({
      idToken,
      ...(organizationName ? { organizationName } : {}),
    }),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    if (json.code === "ORGANIZATION_REQUIRED" && json.data?.email) {
      throw new GoogleOrganizationRequiredError(
        json.message || "Please enter an organization name to finish setup.",
        json.data.email,
        json.data.name || ""
      );
    }
    throw new Error(json.message || "Google sign-in failed.");
  }

  setAccessToken(json.data.accessToken);
  return json.data;
}

export async function logout(): Promise<void> {
  try {
    await fetch(`${getApiBaseUrl()}/api/auth/logout`, {
      method: "POST",
      credentials: "include",
    });
  } finally {
    setAccessToken(null);
  }
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  try {
    const refreshRes = await fetch(`${getApiBaseUrl()}/api/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });
    if (!refreshRes.ok) {
      setAccessToken(null);
      return null;
    }
    const refreshJson = await refreshRes.json();
    if (!refreshJson.success || !refreshJson.data?.accessToken) {
      setAccessToken(null);
      return null;
    }
    setAccessToken(refreshJson.data.accessToken);

    const meRes = await apiFetch("/api/auth/me", { cache: "no-store" });
    if (!meRes.ok) {
      setAccessToken(null);
      return null;
    }
    const meJson = await meRes.json();
    return meJson.data ?? null;
  } catch {
    setAccessToken(null);
    return null;
  }
}
