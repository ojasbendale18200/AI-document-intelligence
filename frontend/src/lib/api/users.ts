import { apiFetch } from "./client";
import type { ManagedUser, RoleSummary } from "@/src/types/auth";

export async function getUsers(): Promise<ManagedUser[]> {
  const res = await apiFetch("/api/users", { cache: "no-store" });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Failed to load users.");
  }
  return json.data ?? [];
}

export async function getRoles(): Promise<RoleSummary[]> {
  const res = await apiFetch("/api/users/roles", { cache: "no-store" });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Failed to load roles.");
  }
  return json.data ?? [];
}

export async function getAvailableReviewers(): Promise<
  Array<{ id: string; name: string; email: string; role: { id: string; name: string } }>
> {
  const res = await apiFetch("/api/users/reviewers", { cache: "no-store" });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Failed to load reviewers.");
  }
  return json.data ?? [];
}

export async function createUser(payload: {
  name: string;
  email: string;
  password: string;
  roleId: string;
  isActive?: boolean;
}): Promise<ManagedUser> {
  const res = await apiFetch("/api/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Failed to create user.");
  }
  return json.data;
}

export async function updateUser(
  id: string,
  payload: { name?: string; roleId?: string; isActive?: boolean }
): Promise<ManagedUser> {
  const res = await apiFetch(`/api/users/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Failed to update user.");
  }
  return json.data;
}
