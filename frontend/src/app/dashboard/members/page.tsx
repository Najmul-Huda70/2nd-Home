"use client";

import { useEffect, useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
import { useCurrentUser } from "@/components/CurrentUserContext";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Member, PendingRequest } from "@/lib/types";

export default function MembersPage() {
  const { user } = useCurrentUser();
  const [members, setMembers] = useState<Member[]>([]);
  const [pending, setPending] = useState<PendingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [handoverTarget, setHandoverTarget] = useState("");
  const [closeCycleOnHandover, setCloseCycleOnHandover] = useState(true);
  const [handingOver, setHandingOver] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  function copyInviteCode() {
    if (!user?.mess?.inviteCode) return;
    navigator.clipboard.writeText(user.mess.inviteCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  }

  function load() {
    setLoading(true);
    Promise.all([
      api.get<Member[]>("/users"),
      api.get<PendingRequest[]>("/users/pending"),
    ])
      .then(([m, p]) => {
        setMembers(m);
        setPending(p);
      })
      .finally(() => setLoading(false));
  }

  // load() sets the loading flag before an async fetch; this is the intended
  // loading-state pattern here, not a cascading-render bug.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(load, []);

  async function decide(id: string, decision: "APPROVED" | "REJECTED") {
    setError(null);
    try {
      await api.patch(`/users/pending/${id}`, { decision });
      load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't update the request.");
    }
  }

  async function handleHandover(e: React.FormEvent) {
    e.preventDefault();
    if (!handoverTarget) return;
    setHandingOver(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.post<{ name: string }>("/users/handover", {
        newManagerId: handoverTarget,
        closeCycle: closeCycleOnHandover,
      });
      setNotice(
        `Manager role transferred to ${res.name}. Refresh to see your updated permissions.`
      );
      load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't transfer the role.");
    } finally {
      setHandingOver(false);
    }
  }

  const otherApprovedMembers = members.filter((m) => m.id !== user?.id);

  return (
    <div>
      <div className="mb-8">
        <p className="text-xs uppercase tracking-widest text-muted mb-1">Members</p>
        <h1 className="font-display text-3xl text-ink">Roster &amp; approvals</h1>
      </div>

      {user?.mess && (
        <div className="ledger-card px-6 py-5 mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-muted mb-1">
              Mess invite code — {user.mess.name}
            </p>
            <p className="font-mono text-xl font-semibold text-ink tracking-wider">
              {user.mess.inviteCode}
            </p>
          </div>
          <button
            type="button"
            onClick={copyInviteCode}
            className="rounded-card border border-paper-line bg-white/70 px-4 py-2 text-sm font-medium text-ink hover:border-teal transition-colors"
          >
            {copiedCode ? "Copied!" : "Copy invite code"}
          </button>
        </div>
      )}

      {error && (
        <div className="mb-6 rounded-card bg-brick-soft/40 border border-brick/30 text-ink text-sm px-4 py-3">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-6 rounded-card bg-turmeric-soft/40 border border-turmeric-deep/30 text-ink text-sm px-4 py-3">
          {notice}
        </div>
      )}

      <div className="ledger-card overflow-hidden mb-6">
        <p className="text-xs uppercase tracking-widest text-muted px-6 pt-5 pb-3">
          Pending join requests
        </p>
        {loading ? (
          <p className="px-6 pb-5 text-sm text-muted">Loading…</p>
        ) : pending.length === 0 ? (
          <p className="px-6 pb-5 text-sm text-muted">No requests waiting.</p>
        ) : (
          <table className="w-full text-sm">
            <tbody>
              {pending.map((p) => (
                <tr key={p.id} className="border-b border-paper-line last:border-0">
                  <td className="px-6 py-3">
                    <p className="font-medium text-ink">{p.name}</p>
                    <p className="text-xs text-muted">{p.email}</p>
                  </td>
                  <td className="px-6 py-3 text-right space-x-3">
                    <button
                      onClick={() => decide(p.id, "APPROVED")}
                      className="text-sm font-medium text-teal-deep hover:underline"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => decide(p.id, "REJECTED")}
                      className="text-sm font-medium text-brick hover:underline"
                    >
                      Reject
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="ledger-card overflow-hidden mb-6">
        <p className="text-xs uppercase tracking-widest text-muted px-6 pt-5 pb-3">
          Approved members
        </p>
        {loading ? (
          <p className="px-6 pb-5 text-sm text-muted">Loading…</p>
        ) : (
          <table className="w-full text-sm">
            <tbody>
              {members.map((m) => (
                <tr key={m.id} className="border-b border-paper-line last:border-0">
                  <td className="px-6 py-3">
                    <p className="font-medium text-ink">
                      {m.name} {m.id === user?.id && <span className="text-muted">(you)</span>}
                    </p>
                    <p className="text-xs text-muted">{m.email}</p>
                  </td>
                  <td className="px-6 py-3 text-right">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        m.role === "MANAGER"
                          ? "bg-turmeric-soft/60 text-turmeric-deep"
                          : "bg-teal/10 text-teal-deep"
                      }`}
                    >
                      {m.role === "MANAGER" ? "Manager" : "Member"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="ledger-card pl-8 pr-6 py-6">
        <p className="text-xs uppercase tracking-widest text-muted mb-1">Role handover</p>
        <p className="text-sm text-muted mb-4">
          Hand the Manager role to another approved member. You&apos;ll become a regular member.
        </p>
        <form onSubmit={handleHandover} className="space-y-4">
          <div className="flex flex-wrap gap-3 items-center">
            <Select value={handoverTarget} onValueChange={setHandoverTarget}>
              <SelectTrigger
                aria-label="Select member for role handover"
                className="flex-1 min-w-[220px] h-10 font-body text-sm"
              >
                <SelectValue placeholder="Select a member…" />
              </SelectTrigger>
              <SelectContent>
                {otherApprovedMembers.map((m) => (
                  <SelectItem key={m.id} value={m.id} className="font-body text-sm">
                    {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="submit"
              variant="destructive"
              disabled={!handoverTarget || handingOver}
              className="h-10 px-5"
            >
              {handingOver ? "Transferring…" : "Transfer role"}
            </Button>
          </div>
          <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={closeCycleOnHandover}
              onChange={(e) => setCloseCycleOnHandover(e.target.checked)}
              className="rounded border-paper-line accent-teal"
            />
            <span>
              Close current accounting cycle &amp; start a new cycle for the new Manager
              <span className="text-muted"> (uncheck for temporary/emergency handover)</span>
            </span>
          </label>
        </form>
      </div>
    </div>
  );
}
