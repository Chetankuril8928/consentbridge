"use client";

import { useState } from "react";
import { Plus, Shield, Users } from "lucide-react";
import { apiFetch, AuthUser, Company } from "@/lib/api";

export interface AuditLogItem {
  id: string;
  actor_label: string;
  action: string;
  target_type: string;
  target_id: string;
  created_at: string;
}

export function TeamAndAuditTab({
  company,
  team,
  auditLogs,
  canAdmin,
  onReload,
}: {
  company: Company;
  team: AuthUser[];
  auditLogs: AuditLogItem[];
  canAdmin: boolean;
  onReload: () => Promise<void>;
}) {
  const [dpoName, setDpoName] = useState(company.dpo_name || "");
  const [dpoEmail, setDpoEmail] = useState(company.dpo_email || "");
  const [domain, setDomain] = useState(company.domain || "");
  const [memberName, setMemberName] = useState("");
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState<"admin" | "compliance_manager" | "viewer">("compliance_manager");
  const [memberPassword, setMemberPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function saveCompany(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await apiFetch("/company/", {
        method: "PATCH",
        body: JSON.stringify({ dpo_name: dpoName, dpo_email: dpoEmail, domain }),
      });
      setMessage("Company settings saved.");
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save company profile.");
    }
  }

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await apiFetch("/team/", {
        method: "POST",
        body: JSON.stringify({
          full_name: memberName,
          email: memberEmail,
          role: memberRole,
          password: memberPassword,
        }),
      });
      setMemberName("");
      setMemberEmail("");
      setMemberPassword("");
      setMessage("Team member added.");
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add team member.");
    }
  }

  return (
    <div className="space-y-6">
      {message && (
        <div className="rounded-[6px] border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs text-teal-900">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-[6px] border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      {canAdmin && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={saveCompany} className="space-y-3 rounded-[6px] border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-slate-900">Organization &amp; DPO Settings</h3>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">DPO Name</label>
              <input
                value={dpoName}
                onChange={(e) => setDpoName(e.target.value)}
                className="w-full rounded-[6px] border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">DPO Email</label>
              <input
                type="email"
                value={dpoEmail}
                onChange={(e) => setDpoEmail(e.target.value)}
                className="w-full rounded-[6px] border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Primary Domain</label>
              <input
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                className="w-full rounded-[6px] border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <button
              type="submit"
              className="rounded-[6px] bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Save Settings
            </button>
          </form>

          <form onSubmit={addMember} className="space-y-3 rounded-[6px] border border-slate-200 bg-white p-5">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <Plus className="h-4 w-4 text-blue-700" />
              Add Team Member
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                placeholder="Full Name"
                className="rounded-[6px] border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                required
                type="email"
                value={memberEmail}
                onChange={(e) => setMemberEmail(e.target.value)}
                placeholder="Email"
                className="rounded-[6px] border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={memberRole}
                onChange={(e) => setMemberRole(e.target.value as "admin" | "compliance_manager" | "viewer")}
                className="rounded-[6px] border border-slate-300 bg-white px-3 py-1.5 text-sm"
              >
                <option value="compliance_manager">Compliance Manager</option>
                <option value="viewer">Viewer</option>
                <option value="admin">Company Admin</option>
              </select>
              <input
                required
                type="password"
                minLength={8}
                value={memberPassword}
                onChange={(e) => setMemberPassword(e.target.value)}
                placeholder="Temp password (min 8 chars)"
                className="rounded-[6px] border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <button
              type="submit"
              className="rounded-[6px] bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Add Member
            </button>
          </form>
        </div>
      )}

      <div className="rounded-[6px] border border-slate-200 bg-white p-5">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Users className="h-4 w-4 text-blue-700" />
          Team Roster ({team.length})
        </h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 uppercase text-slate-500">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {team.map((m) => (
                <tr key={m.id}>
                  <td className="py-2 pr-4 font-semibold text-slate-900">{m.full_name}</td>
                  <td className="py-2 pr-4 font-mono text-slate-700">{m.email}</td>
                  <td className="py-2 pr-4 capitalize text-slate-700">{m.role.replace("_", " ")}</td>
                  <td className="py-2">{m.is_active ? "Active" : "Inactive"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-[6px] border border-slate-200 bg-white p-5">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Shield className="h-4 w-4 text-teal-700" />
          Immutable Tenant Audit Log
        </h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 uppercase text-slate-500">
                <th className="py-2 pr-4">Timestamp</th>
                <th className="py-2 pr-4">Actor</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2">Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2 pr-4 text-slate-500">{new Date(log.created_at).toLocaleString()}</td>
                  <td className="py-2 pr-4 font-mono text-slate-700">{log.actor_label}</td>
                  <td className="py-2 pr-4 font-semibold text-blue-700">{log.action}</td>
                  <td className="py-2 text-slate-600">{log.target_type}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
