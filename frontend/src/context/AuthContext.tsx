"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  demoLogin as apiDemoLogin,
  fetchCurrentUser,
  login as apiLogin,
  loginWithGoogle as apiLoginWithGoogle,
  logout as apiLogout,
  registerOrganization as apiRegisterOrganization,
} from "@/src/lib/api/auth";
import type { AuthUser } from "@/src/types/auth";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  loginWithGoogle: (
    idToken: string,
    organizationName?: string
  ) => Promise<AuthUser>;
  registerOrganization: (input: {
    organizationName: string;
    adminName: string;
    email: string;
    password: string;
  }) => Promise<AuthUser>;
  demoLogin: (
    role?: "FINANCE_MANAGER" | "REVIEWER" | "AUDITOR"
  ) => Promise<AuthUser>;
  logout: () => Promise<void>;
  hasPermission: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function init() {
      const current = await fetchCurrentUser();
      if (active) {
        setUser(current);
        setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiLogin(email, password);
    setUser(res.user);
    return res.user;
  }, []);

  const loginWithGoogle = useCallback(
    async (idToken: string, organizationName?: string) => {
      const res = await apiLoginWithGoogle(idToken, organizationName);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const registerOrganization = useCallback(
    async (input: {
      organizationName: string;
      adminName: string;
      email: string;
      password: string;
    }) => {
      const res = await apiRegisterOrganization(input);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const demoLogin = useCallback(
    async (role: "FINANCE_MANAGER" | "REVIEWER" | "AUDITOR" = "FINANCE_MANAGER") => {
      const res = await apiDemoLogin(role);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const logout = useCallback(async () => {
    await apiLogout();
    setUser(null);
  }, []);

  const hasPermission = useCallback(
    (permission: string) => {
      if (!user) return false;
      return user.permissions.includes(permission);
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        loginWithGoogle,
        registerOrganization,
        demoLogin,
        logout,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return ctx;
}
