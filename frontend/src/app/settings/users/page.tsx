"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/src/context/AuthContext";
import BannerAlert from "@/src/components/ui/BannerAlert";
import {
  createUser,
  getRoles,
  getUsers,
  updateUser,
} from "@/src/lib/api/users";
import type { ManagedUser, RoleSummary } from "@/src/types/auth";

export default function UserManagementPage() {
  const { user: currentUser, hasPermission } = useAuth();
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [roles, setRoles] = useState<RoleSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Create User modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [roleId, setRoleId] = useState("");

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [uList, rList] = await Promise.all([getUsers(), getRoles()]);
      setUsers(uList);
      setRoles(rList);
      const assignable = rList.filter((r) => r.name !== "ADMIN");
      if (assignable.length > 0 && !roleId) {
        setRoleId(assignable[0].id);
      }
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to load users.",
      });
    } finally {
      setLoading(false);
    }
  }, [roleId]);

  useEffect(() => {
    if (hasPermission("USER_MANAGE")) {
      void loadData();
    } else {
      setLoading(false);
    }
  }, [hasPermission, loadData]);

  if (!hasPermission("USER_MANAGE")) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm font-medium text-red-700">
        You do not have permission to access User Management (requires{" "}
        <code>USER_MANAGE</code>).
      </div>
    );
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setSubmitting(true);
    try {
      await createUser({ name, email, password, roleId, isActive: true });
      setModalOpen(false);
      setName("");
      setEmail("");
      setPassword("");
      setBanner({ type: "success", text: `User "${name}" created.` });
      await loadData();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to create user.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRoleChange(target: ManagedUser, newRoleId: string) {
    try {
      setBanner(null);
      await updateUser(target.id, { roleId: newRoleId });
      setBanner({
        type: "success",
        text: `Updated role for "${target.name}".`,
      });
      await loadData();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update role.",
      });
    }
  }

  async function handleToggleActive(target: ManagedUser) {
    try {
      setBanner(null);
      await updateUser(target.id, { isActive: !target.isActive });
      setBanner({
        type: "success",
        text: `${target.name} is now ${!target.isActive ? "active" : "deactivated"}.`,
      });
      await loadData();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update status.",
      });
    }
  }

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            User Management
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage employee accounts, assign RBAC roles, and control access.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="rounded-xl bg-[#6d28d9] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-[#5b21b6] transition-colors"
        >
          + Create User
        </button>
      </div>

      {banner && <BannerAlert type={banner.type} text={banner.text} />}

      {/* Users Table */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900">
            All Users ({users.length})
          </h2>
          <button
            type="button"
            onClick={() => void loadData()}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-slate-500">
            Loading users...
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pr-4">Name</th>
                  <th className="py-3 pr-4">Email</th>
                  <th className="py-3 pr-4">Role</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  const isOrgAdmin = u.role.name === "ADMIN";
                  const rowRoles = isOrgAdmin
                    ? roles.filter((r) => r.name === "ADMIN")
                    : roles.filter((r) => r.name !== "ADMIN");
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pr-4 font-semibold text-slate-900">
                        {u.name}{" "}
                        {isSelf && (
                          <span className="ml-1 text-[10px] font-bold text-indigo-600">
                            (You)
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 pr-4 text-xs text-slate-600">
                        {u.email}
                      </td>
                      <td className="py-3.5 pr-4">
                        <select
                          value={u.roleId}
                          disabled={isOrgAdmin}
                          onChange={(e) =>
                            void handleRoleChange(u, e.target.value)
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed"
                        >
                          {rowRoles.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name.replace("_", " ")}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 pr-4">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                            u.isActive
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-red-200 bg-red-50 text-red-700"
                          }`}
                        >
                          {u.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="py-3.5 text-right">
                        <button
                          type="button"
                          disabled={isSelf && u.isActive}
                          onClick={() => void handleToggleActive(u)}
                          className={`rounded-lg border px-3 py-1 text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                            u.isActive
                              ? "border-red-200 bg-white text-red-600 hover:bg-red-50"
                              : "border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50"
                          }`}
                        >
                          {u.isActive ? "Deactivate" : "Activate"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Create User Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <form
            onSubmit={(e) => void handleCreateUser(e)}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Create User</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-sm font-semibold text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Employee name"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Work Email *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="employee@abc.com"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Initial Password * (min 6 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Role *
                </label>
                <select
                  value={roleId}
                  onChange={(e) => setRoleId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  {roles
                    .filter((r) => r.name !== "ADMIN")
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name.replace("_", " ")}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-[#6d28d9] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#5b21b6] disabled:opacity-50"
              >
                {submitting ? "Creating..." : "Create User"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
