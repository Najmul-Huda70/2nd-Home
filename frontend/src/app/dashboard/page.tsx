"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Download, Lock, Printer } from "lucide-react";
import { api, ApiRequestError } from "@/lib/api";
import { useCurrentUser } from "@/components/CurrentUserContext";
import CycleSelect from "@/components/CycleSelect";
import StatCard from "@/components/StatCard";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ActionTooltip } from "@/components/ui/tooltip";
import type { MessCycle, MessSummary, PendingRequest } from "@/lib/types";

const MemberBalanceTable = dynamic(() => import("@/components/MemberBalanceTable"), {
  loading: () => <TableSkeleton />,
});

function money(n: number) {
  return `৳${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function TableSkeleton() {
  return (
    <Card className="pl-8 pr-6 py-6 space-y-3" aria-hidden="true">
      <div className="h-3 w-40 rounded bg-paper-line/70 animate-pulse" />
      <div className="h-8 w-full rounded bg-paper-line/40 animate-pulse" />
      <div className="h-8 w-full rounded bg-paper-line/40 animate-pulse" />
      <div className="h-8 w-full rounded bg-paper-line/40 animate-pulse" />
    </Card>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading overview ledger">
      <Card>
        <CardHeader>
          <div className="h-3 w-36 rounded bg-paper-line/70 animate-pulse" />
        </CardHeader>
        <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="pl-7 pr-5 py-4 min-h-[104px] animate-pulse" />
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <div className="h-3 w-28 rounded bg-paper-line/70 animate-pulse" />
        </CardHeader>
        <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="pl-7 pr-5 py-4 min-h-[104px] animate-pulse" />
          ))}
        </CardContent>
      </Card>
      <TableSkeleton />
    </div>
  );
}

export default function OverviewPage() {
  const { user } = useCurrentUser();
  const [cycles, setCycles] = useState<MessCycle[]>([]);
  const [cycleId, setCycleId] = useState("");
  const [summary, setSummary] = useState<MessSummary | null>(null);
  const [pending, setPending] = useState<PendingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [lockError, setLockError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [nextLabel, setNextLabel] = useState("");
  const [isPendingTransition, startTransition] = useTransition();
  const skipNextCycleFetch = useRef(false);

  const loadCyclesAndSummary = useCallback((preferredCycleId?: string) => {
    setLoading(true);
    api
      .get<MessCycle[]>("/summary/cycles")
      .then((list) => {
        setCycles(list);
        const targetId =
          preferredCycleId && list.some((c) => c.id === preferredCycleId)
            ? preferredCycleId
            : (list.find((c) => c.status === "OPEN")?.id ?? list[0]?.id ?? "");
        skipNextCycleFetch.current = true;
        setCycleId(targetId);
        return api.get<MessSummary>(targetId ? `/summary?cycleId=${targetId}` : "/summary");
      })
      .then(setSummary)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadCyclesAndSummary();
  }, [loadCyclesAndSummary]);

  useEffect(() => {
    if (!cycleId) return;
    if (skipNextCycleFetch.current) {
      skipNextCycleFetch.current = false;
      return;
    }
    let cancelled = false;
    setLoading(true);
    api
      .get<MessSummary>(`/summary?cycleId=${cycleId}`)
      .then((data) => {
        if (!cancelled) setSummary(data);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [cycleId]);

  useEffect(() => {
    if (user?.role === "MANAGER") {
      api.get<PendingRequest[]>("/users/pending").then(setPending).catch(() => {});
    }
  }, [user]);

  const handleCycleChange = useCallback((nextId: string) => {
    startTransition(() => {
      setCycleId(nextId);
    });
  }, []);

  const handleCloseCycle = useCallback(async () => {
    if (!summary || summary.isClosed) return;
    setClosing(true);
    setLockError(null);
    try {
      const res = await api.post<{ nextCycle: MessCycle }>("/summary/close", {
        label: nextLabel.trim() || undefined,
      });
      setNextLabel("");
      setConfirmOpen(false);
      loadCyclesAndSummary(res.nextCycle.id);
    } catch (err) {
      setLockError(err instanceof ApiRequestError ? err.message : "Could not close cycle.");
    } finally {
      setClosing(false);
    }
  }, [summary, nextLabel, loadCyclesAndSummary]);

  const exportCsv = useCallback(() => {
    if (!summary) return;
    const headers = [
      "Member",
      "Opening Balance",
      "Meals",
      "Meal Cost",
      "Shared Charge",
      "Total Cost",
      "Deposit",
      "Closing Balance",
    ];
    const rows = summary.perMember.map((m) => [
      `"${m.name.replace(/"/g, '""')}"`,
      m.openingBalance.toFixed(2),
      m.meals,
      m.mealCost.toFixed(2),
      m.sharedFixedCharge.toFixed(2),
      m.totalCost.toFixed(2),
      m.deposit.toFixed(2),
      m.balance.toFixed(2),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `2nd-home-cycle-${summary.cycleNumber}-ledger.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [summary]);

  const myRow = useMemo(
    () => summary?.perMember.find((m) => m.userId === user?.id),
    [summary, user?.id]
  );

  const firstName = user?.name.split(" ")[0];

  return (
    <div>
      <header className="flex flex-wrap items-start justify-between gap-4 mb-8">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted mb-1">Overview</p>
          <h1 className="font-display text-3xl text-ink min-h-[36px]">
            {firstName ? `Good to see you, ${firstName}` : "Overview"}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {summary && (
            <>
              <ActionTooltip label="Export CSV">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Export CSV"
                  onClick={exportCsv}
                >
                  <Download className="h-4 w-4" />
                </Button>
              </ActionTooltip>
              <ActionTooltip label="Print / PDF">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Print or save PDF"
                  onClick={() => window.print()}
                >
                  <Printer className="h-4 w-4" />
                </Button>
              </ActionTooltip>
              {user?.role === "MANAGER" && !summary.isClosed && (
                <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
                  <ActionTooltip label="Close cycle & start next">
                    <AlertDialogTrigger asChild>
                      <Button
                        size="icon"
                        aria-label="Close cycle and start next"
                        disabled={closing}
                      >
                        <Lock className="h-4 w-4" />
                      </Button>
                    </AlertDialogTrigger>
                  </ActionTooltip>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>
                        Close Cycle #{summary.cycleNumber} &amp; start next?
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        This will lock <strong>Cycle #{summary.cycleNumber}</strong> so meals,
                        expenses, and deposits can no longer be edited. Every member&apos;s closing
                        balance will automatically carry forward as the opening balance of{" "}
                        <strong>Cycle #{summary.cycleNumber + 1}</strong>.
                      </AlertDialogDescription>
                    </AlertDialogHeader>

                    <div className="mt-4">
                      <label
                        htmlFor="next-cycle-label"
                        className="block text-xs uppercase tracking-widest text-muted mb-1.5"
                      >
                        Next cycle label (optional)
                      </label>
                      <input
                        id="next-cycle-label"
                        value={nextLabel}
                        onChange={(e) => setNextLabel(e.target.value)}
                        placeholder={`e.g. Cycle #${summary.cycleNumber + 1} · Winter`}
                        className="w-full rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-teal outline-hidden"
                      />
                    </div>

                    <AlertDialogFooter>
                      <AlertDialogCancel disabled={closing}>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        disabled={closing}
                        onClick={(e) => {
                          e.preventDefault();
                          handleCloseCycle();
                        }}
                      >
                        {closing ? "Closing…" : "Confirm & start next"}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </>
          )}
        </div>
      </header>

      {lockError && (
        <div
          role="alert"
          className="mb-6 rounded-card bg-brick-soft/40 border border-brick/30 text-ink text-sm px-4 py-3"
        >
          {lockError}
        </div>
      )}

      <div aria-live="polite" className="mb-6 min-h-[44px] print:hidden">
        {cycles.length > 0 ? (
          <CycleSelect
            cycles={cycles}
            value={cycleId}
            onChange={handleCycleChange}
            className={`w-full h-11 px-4 text-sm ${
              summary?.isClosed
                ? "bg-turmeric-soft/40 border-turmeric-deep/30"
                : "bg-white/70 border-paper-line"
            }`}
          />
        ) : (
          <div className="h-11 w-full rounded-card border border-paper-line bg-white/60 animate-pulse" />
        )}
      </div>

      {user?.role === "MANAGER" && pending.length > 0 && (
        <div className="mb-6 rounded-card bg-turmeric-soft/40 border border-turmeric-deep/30 px-5 py-3.5 flex items-center justify-between">
          <p className="text-sm text-ink">
            <strong>{pending.length}</strong> join request{pending.length > 1 ? "s" : ""}{" "}
            waiting on your approval.
          </p>
          <Link
            href="/dashboard/members"
            className="text-sm font-medium text-teal-deep hover:underline"
          >
            Review →
          </Link>
        </div>
      )}

      {loading || !summary ? (
        <OverviewSkeleton />
      ) : (
        <div className={isPendingTransition ? "opacity-75 transition-opacity" : undefined}>
          <section aria-labelledby="cycle-glance-heading" className="mb-6">
            <Card>
              <CardHeader>
                <CardTitle id="cycle-glance-heading">
                  Cycle #{summary.cycleNumber}, at a glance
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <StatCard label="Meal Rate" value={money(summary.mealRate)} hint="per meal" />
                <StatCard label="Total Meals" value={summary.totalMeals.toString()} hint="cycle-wide" />
                <StatCard label="Total Expense" value={money(summary.totalExpense)} hint="this cycle" />
                <StatCard
                  label="Cash in Hand"
                  value={money(summary.cashInHand)}
                  tone={summary.cashInHand >= 0 ? "positive" : "negative"}
                  hint="available for bazaar"
                />
              </CardContent>
            </Card>
          </section>

          {myRow && (
            <section aria-labelledby="your-ledger-heading" className="mb-6">
              <Card>
                <CardHeader>
                  <CardTitle id="your-ledger-heading">Your ledger</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <StatCard label="Your Meals" value={myRow.meals.toString()} />
                  <StatCard label="Your Cost" value={money(myRow.totalCost)} />
                  <StatCard label="Your Deposit" value={money(myRow.deposit)} />
                  <StatCard
                    label="Balance"
                    value={money(myRow.balance)}
                    tone={myRow.balance >= 0 ? "positive" : "negative"}
                    hint={myRow.balance >= 0 ? "in credit" : "due to mess"}
                  />
                </CardContent>
              </Card>
            </section>
          )}

          <MemberBalanceTable cycleNumber={summary.cycleNumber} members={summary.perMember} />
        </div>
      )}
    </div>
  );
}
