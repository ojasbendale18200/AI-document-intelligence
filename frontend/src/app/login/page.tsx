"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/src/context/AuthContext";
import BannerAlert from "@/src/components/ui/BannerAlert";
import GoogleSignInButton from "@/src/components/auth/GoogleSignInButton";
import { GoogleOrganizationRequiredError } from "@/src/lib/api/auth";
import type { AuthUser } from "@/src/types/auth";

const PORTFOLIO_DEMO_ROLES: Array<{
  role: "FINANCE_MANAGER" | "REVIEWER" | "AUDITOR";
  label: string;
  subtitle: string;
}> = [
  {
    role: "FINANCE_MANAGER",
    label: "Try as Finance Manager",
    subtitle: "Upload, process, POs & analytics",
  },
  {
    role: "REVIEWER",
    label: "Try as Reviewer",
    subtitle: "Inspect discrepancies & approve/reject",
  },
  {
    role: "AUDITOR",
    label: "Try as Auditor",
    subtitle: "Read-only audit logs & analytics",
  },
];

function getLandingRoute(u: AuthUser): string {
  if (u.permissions.includes("DOCUMENT_VIEW")) return "/";
  if (u.permissions.includes("REVIEW_VIEW")) return "/reviews";
  return "/analytics";
}

export default function LoginPage() {
  const router = useRouter();
  const {
    user,
    loading,
    login,
    loginWithGoogle,
    registerOrganization,
    demoLogin,
  } = useAuth();

  const [mode, setMode] = useState<"login" | "register">("login");

  // Sign-in state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Org registration state
  const [organizationName, setOrganizationName] = useState("");
  const [adminName, setAdminName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");

  // Pending Google onboarding (when brand-new Google user needs an Organization Name)
  const [pendingGoogle, setPendingGoogle] = useState<{
    idToken: string;
    email: string;
    name: string;
  } | null>(null);
  const [googleOrgName, setGoogleOrgName] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [demoLoadingRole, setDemoLoadingRole] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("mode") === "register") {
        setMode("register");
      }
    }
  }, []);

  useEffect(() => {
    if (!loading && user) {
      router.replace(getLandingRoute(user));
    }
  }, [user, loading, router]);

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const loggedIn = await login(email, password);
      router.replace(getLandingRoute(loggedIn));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const created = await registerOrganization({
        organizationName,
        adminName,
        email: regEmail,
        password: regPassword,
      });
      router.replace(getLandingRoute(created));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Organization registration failed."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleCredential(idToken: string) {
    setError(null);
    setSubmitting(true);
    try {
      const orgNameForSignup =
        mode === "register" && organizationName.trim()
          ? organizationName.trim()
          : undefined;
      const loggedIn = await loginWithGoogle(idToken, orgNameForSignup);
      router.replace(getLandingRoute(loggedIn));
    } catch (err) {
      if (err instanceof GoogleOrganizationRequiredError) {
        setPendingGoogle({
          idToken,
          email: err.email,
          name: err.name,
        });
        setGoogleOrgName(organizationName.trim());
        setError(null);
      } else {
        setError(
          err instanceof Error ? err.message : "Google sign-in failed."
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCompleteGoogleSignup(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingGoogle) return;
    setError(null);
    setSubmitting(true);
    try {
      const created = await loginWithGoogle(
        pendingGoogle.idToken,
        googleOrgName.trim()
      );
      router.replace(getLandingRoute(created));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to create workspace with Google."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoLogin(
    role: "FINANCE_MANAGER" | "REVIEWER" | "AUDITOR"
  ) {
    setError(null);
    setDemoLoadingRole(role);
    try {
      const demoUser = await demoLogin(role);
      router.replace(getLandingRoute(demoUser));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo login failed.");
    } finally {
      setDemoLoadingRole(null);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md space-y-5 rounded-2xl border border-slate-200 bg-white p-7 shadow-lg">
        {/* Brand Header */}
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#6d28d9] text-white shadow-xs">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.9a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" />
              <path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65" />
              <path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65" />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              AI Document Intelligence
            </h1>
            <p className="text-xs text-slate-500">
              Multi-tenant invoice automation &amp; financial review platform.
            </p>
          </div>
        </div>

        {pendingGoogle ? (
          <form
            onSubmit={(e) => void handleCompleteGoogleSignup(e)}
            className="space-y-4 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4"
          >
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Complete Workspace Setup
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Signed in with Google as{" "}
                <span className="font-semibold">{pendingGoogle.email}</span>.
                Enter your organization name to create your Admin workspace.
              </p>
            </div>

            {error && <BannerAlert type="error" text={error} />}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Organization Name *
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={googleOrgName}
                onChange={(e) => setGoogleOrgName(e.target.value)}
                placeholder="Acme Finance Pvt. Ltd."
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#6d28d9] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPendingGoogle(null);
                  setError(null);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 rounded-xl bg-[#6d28d9] py-2 text-xs font-bold text-white shadow-xs hover:bg-[#5b21b6] disabled:opacity-50 transition-colors"
              >
                {submitting
                  ? "Creating Workspace..."
                  : "Create Organization & Continue"}
              </button>
            </div>
          </form>
        ) : (
          <>
            {/* Mode Switcher Tabs */}
            <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                  mode === "login"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                  mode === "register"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Create Organization
              </button>
            </div>

            {error && <BannerAlert type="error" text={error} />}

            {mode === "login" ? (
              <form
                onSubmit={(e) => void handleLoginSubmit(e)}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Work Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#6d28d9] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#6d28d9] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || demoLoadingRole !== null}
                  className="w-full rounded-xl bg-[#6d28d9] py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#5b21b6] disabled:opacity-50 transition-colors"
                >
                  {submitting ? "Signing in..." : "Sign In"}
                </button>
              </form>
            ) : (
              <form
                onSubmit={(e) => void handleRegisterSubmit(e)}
                className="space-y-3.5"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Organization Name *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    placeholder="Acme Finance Pvt. Ltd."
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-[#6d28d9] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Admin Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-[#6d28d9] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Admin Work Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="admin@acmefinance.com"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-[#6d28d9] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Password * (min 6 chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-[#6d28d9] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || demoLoadingRole !== null}
                  className="w-full rounded-xl bg-[#6d28d9] py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#5b21b6] disabled:opacity-50 transition-colors"
                >
                  {submitting
                    ? "Creating Workspace..."
                    : "Create Organization & Sign In"}
                </button>
              </form>
            )}

            {/* Google OAuth Sign-In */}
            <div className="space-y-3">
              <div className="relative flex items-center justify-center">
                <div className="border-t border-slate-200 w-full" />
                <span className="bg-white px-2.5 text-[11px] font-medium text-slate-400 whitespace-nowrap">
                  or continue with Google
                </span>
                <div className="border-t border-slate-200 w-full" />
              </div>

              <GoogleSignInButton
                onCredential={(token) => void handleGoogleCredential(token)}
                text={mode === "register" ? "signup_with" : "continue_with"}
                disabled={submitting || demoLoadingRole !== null}
              />
            </div>
          </>
        )}

        {/* 1-Click Portfolio Demo Sandbox */}
        <div className="border-t border-slate-100 pt-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
              Live Demo Sandbox
            </span>
            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 border border-indigo-100">
              No Sign-Up Required
            </span>
          </div>
          <p className="text-[11px] text-slate-500">
            Explore sample invoices, AI extraction, PO matching &amp; analytics in
            1 click. Destructive actions are safely disabled.
          </p>

          <div className="grid grid-cols-1 gap-2">
            {PORTFOLIO_DEMO_ROLES.map((item) => {
              const isBusy = demoLoadingRole === item.role;
              return (
                <button
                  key={item.role}
                  type="button"
                  disabled={submitting || demoLoadingRole !== null}
                  onClick={() => void handleDemoLogin(item.role)}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2 text-left hover:border-indigo-300 hover:bg-indigo-50/60 disabled:opacity-50 transition-colors"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-800">
                      {isBusy ? "Entering Demo..." : item.label}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {item.subtitle}
                    </div>
                  </div>
                  <span className="text-xs font-bold text-indigo-600">→</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
