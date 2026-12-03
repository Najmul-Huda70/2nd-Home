"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, ApiRequestError } from "@/lib/api";
import { useCurrentUser } from "@/components/CurrentUserContext";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Member, MessSummary, PendingRequest } from "@/lib/types";

function money(n: number) {
  return `৳${Math.abs(n).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function MembersPage() {
  const { user } = useCurrentUser();
  const queryClient = useQueryClient();

  const [members, setMembers] = useState<Member[]>([]);
  const [pending, setPending] = useState<PendingRequest[]>([]);
  const [summary, setSummary] = useState<MessSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [handoverTarget, setHandoverTarget] = useState("");
  const [closeCycleOnHandover, setCloseCycleOnHandover] = useState(true);
  const [handingOver, setHandingOver] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Confirmation modal for Approve / Reject
  const [pendingConfirm, setPendingConfirm] = useState<{
    request: PendingRequest;
    decision: "APPROVED" | "REJECTED";
  } | null>(null);
  const [deciding, setDeciding] = useState(false);

  // Confirmation + settlement modal for Remove Member
  const [removeTarget, setRemoveTarget] = useState<{
    member: Member;
    openingBalance: number;
  } | null>(null);
  const [removing, setRemoving] = useState(false);

  function copyInviteCode() {
    if (!user?.mess?.inviteCode) return;
    navigator.clipboard.writeText(user.mess.inviteCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  }

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      api.get<Member[]>("/users"),
      api.get<PendingRequest[]>("/users/pending"),
      api.get<MessSummary>("/summary"),
    ])
      .then(([m, p, s]) => {
        setMembers(m);
        setPending(p);
        setSummary(s);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const balanceByUserId = useMemo(() => {
    const map = new Map<string, { openingBalance: number; meals: number; deposit: number }>();
    for (const row of summary?.perMember ?? []) {
      map.set(row.userId, {
        openingBalance: row.openingBalance,
        meals: row.meals,
        deposit: row.deposit,
      });
    }
    return map;
  }, [summary]);

  async function confirmDecide() {
    if (!pendingConfirm) return;
    setDeciding(true);
    setError(null);
    setNotice(null);
    try {
      await api.patch(`/users/pending/${pendingConfirm.request.id}`, {
        decision: pendingConfirm.decision,
      });
      setNotice(
        pendingConfirm.decision === "APPROVED"
          ? `${pendingConfirm.request.name} has been approved.`
          : `${pendingConfirm.request.name}'s join request was rejected.`
      );
      setPendingConfirm(null);
      await queryClient.invalidateQueries();
      load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't update the request.");
    } finally {
      setDeciding(false);
    }
  }

  async function confirmRemove() {
    if (!removeTarget) return;
    setRemoving(true);
    setError(null);
    setNotice(null);
    try {
      await api.delete(`/users/${removeTarget.member.id}`);
      setNotice(`${removeTarget.member.name} has been removed from the mess.`);
      setRemoveTarget(null);
      await queryClient.invalidateQueries();
      load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't remove the member.");
    } finally {
      setRemoving(false);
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
      await queryClient.invalidateQueries();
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
            className="rounded-card border border-paper-line bg-white/70 px-4 py-2 text-sm font-medium text-ink hover:border-teal transition-colors cursor-pointer"
          >
            {copiedCode ? "Copied!" : "Copy invite code"}
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-card bg-brick-soft/40 border border-brick/30 text-ink text-sm px-4 py-3"
        >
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
                  <td className="px-6 py-3 text-right space-x-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setPendingConfirm({ request: p, decision: "APPROVED" })}
                      className="text-sm font-medium text-teal-deep hover:underline cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingConfirm({ request: p, decision: "REJECTED" })}
                      className="text-sm font-medium text-brick hover:underline cursor-pointer"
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
              {members.map((m) => {
                const isSelf = m.id === user?.id;
                const stats = balanceByUserId.get(m.id);
                const hasCycleActivity =
                  (stats?.meals ?? 0) > 0 || (stats?.deposit ?? 0) !== 0;

                return (
                  <tr key={m.id} className="border-b border-paper-line last:border-0">
                    <td className="px-6 py-3">
                      <p className="font-medium text-ink">
                        {m.name} {isSelf && <span className="text-muted">(you)</span>}
                      </p>
                      <p className="text-xs text-muted">{m.email}</p>
                    </td>
                    <td className="px-6 py-3 text-right">
                      <div className="inline-flex items-center gap-3 flex-wrap justify-end">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            m.role === "MANAGER"
                              ? "bg-turmeric-soft/60 text-turmeric-deep"
                              : "bg-teal/10 text-teal-deep"
                          }`}
                        >
                          {m.role === "MANAGER" ? "Manager" : "Member"}
                        </span>

                        {!isSelf &&
                          (hasCycleActivity ? (
                            <span
                              title="Close current cycle first before removing"
                              className="text-[11px] text-muted"
                            >
                              Close cycle to remove
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setRemoveTarget({
                                  member: m,
                                  openingBalance: stats?.openingBalance ?? 0,
                                })
                              }
                              className="text-xs font-medium text-brick hover:underline cursor-pointer"
                            >
                              Remove
                            </button>
                          ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="ledger-card pl-6 sm:pl-8 pr-5 sm:pr-6 py-6">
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

      {/* Approve / Reject confirmation modal */}
      <AlertDialog
        open={Boolean(pendingConfirm)}
        onOpenChange={(open) => {
          if (!open) setPendingConfirm(null);
        }}
      >
        <AlertDialogContent>
          {pendingConfirm && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {pendingConfirm.decision === "APPROVED"
                    ? `Approve ${pendingConfirm.request.name}?`
                    : `Reject ${pendingConfirm.request.name}?`}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {pendingConfirm.decision === "APPROVED"
                    ? `${pendingConfirm.request.name} (${pendingConfirm.request.email}) will join your mess as an approved member and can log in immediately.`
                    : `${pendingConfirm.request.name}'s join request (${pendingConfirm.request.email}) will be rejected.`}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={deciding}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  disabled={deciding}
                  className={
                    pendingConfirm.decision === "REJECTED"
                      ? "bg-brick text-paper hover:opacity-90"
                      : undefined
                  }
                  onClick={(e) => {
                    e.preventDefault();
                    confirmDecide();
                  }}
                >
                  {deciding
                    ? "Processing…"
                    : pendingConfirm.decision === "APPROVED"
                      ? "Confirm approve"
                      : "Confirm reject"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>

      {/* Remove Member + Settlement confirmation modal */}
      <AlertDialog
        open={Boolean(removeTarget)}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
      >
        <AlertDialogContent>
          {removeTarget && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  Settle &amp; remove {removeTarget.member.name}?
                </AlertDialogTitle>
                <AlertDialogDescription asChild>
                  <div className="space-y-3 text-sm text-muted">
                    {removeTarget.openingBalance > 0 ? (
                      <p className="rounded-card border border-teal/30 bg-teal/5 px-3.5 py-2.5 text-ink">
                        <strong>{removeTarget.member.name}</strong> has a credit balance of{" "}
                        <strong className="font-mono text-teal-deep">
                          {money(removeTarget.openingBalance)}
                        </strong>{" "}
                        from the previous cycle. Please confirm you have paid/refunded this amount
                        to them before removing.
                      </p>
                    ) : removeTarget.openingBalance < 0 ? (
                      <p className="rounded-card border border-brick/30 bg-brick-soft/30 px-3.5 py-2.5 text-ink">
                        <strong>{removeTarget.member.name}</strong> owes the mess{" "}
                        <strong className="font-mono text-brick">
                          {money(removeTarget.openingBalance)}
                        </strong>{" "}
                        from the previous cycle. Please confirm you have collected this due from
                        them before removing.
                      </p>
                    ) : (
                      <p>
                        <strong>{removeTarget.member.name}</strong> has a settled balance of{" "}
                        <strong className="font-mono">৳0.00</strong> and no activity in the current
                        cycle.
                      </p>
                    )}
                    <p>
                      Once removed, they will no longer appear in active cycles or be able to sign
                      in. Past cycle records remain preserved.
                    </p>
                  </div>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={removing}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  disabled={removing}
                  className="bg-brick text-paper hover:opacity-90"
                  onClick={(e) => {
                    e.preventDefault();
                    confirmRemove();
                  }}
                >
                  {removing
                    ? "Removing…"
                    : removeTarget.openingBalance !== 0
                      ? "Confirm settled & remove"
                      : "Confirm remove"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
