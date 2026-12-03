"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, Printer } from "lucide-react";
import { api, ApiRequestError, notifyDemoReadOnly } from "@/lib/api";
import { useCurrentUser } from "@/components/CurrentUserContext";
import CycleHeaderMeta from "@/components/CycleHeaderMeta";
import CycleStatementView from "@/components/CycleStatementView";

const CycleMealRateChart = dynamic(() => import("@/components/CycleMealRateChart"), {
  ssr: false,
  loading: () => (
    <div
      className="mt-6 h-[324px] rounded-card border border-paper-line bg-white/50 animate-pulse print:hidden"
      aria-hidden="true"
    />
  ),
});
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
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ActionTooltip } from "@/components/ui/tooltip";
import type { MessCycle, MessSummary } from "@/lib/types";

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
    </div>
  );
}

export default function OverviewPage() {
  const { user } = useCurrentUser();
  const queryClient = useQueryClient();
  const [lockError, setLockError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [nextLabel, setNextLabel] = useState("");

  const {
    data: summary,
    isLoading,
    isFetching,
  } = useQuery({
    queryKey: ["summary", "current"],
    queryFn: () => api.get<MessSummary>("/summary"),
  });

  const handleCloseCycle = useCallback(async () => {
    if (!summary || summary.isClosed) return;
    setClosing(true);
    setLockError(null);
    try {
      await api.post<{ nextCycle: MessCycle }>("/summary/close", {
        label: nextLabel.trim() || undefined,
      });
      setNextLabel("");
      setConfirmOpen(false);
      await queryClient.invalidateQueries();
    } catch (err) {
      setLockError(err instanceof ApiRequestError ? err.message : "Could not close cycle.");
    } finally {
      setClosing(false);
    }
  }, [summary, nextLabel, queryClient]);

  const firstName = user?.name.split(" ")[0];

  return (
    <div>
      <header className="flex flex-wrap items-start justify-between gap-4 mb-6 print:hidden">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted mb-1">Overview</p>
          <h1 className="font-display text-3xl text-ink min-h-[36px]">
            {firstName ? `Good to see you, ${firstName}` : "Overview"}
          </h1>
          {summary && (
            <CycleHeaderMeta
              cycleNumber={summary.cycleNumber}
              managerName={summary.manager.name}
              startDate={summary.startDate}
              endDate={summary.endDate}
              isClosed={summary.isClosed}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {summary && (
            <>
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
                <AlertDialog
                  open={confirmOpen}
                  onOpenChange={(open) => {
                    if (open && user?.isDemo) {
                      notifyDemoReadOnly();
                      return;
                    }
                    setConfirmOpen(open);
                  }}
                >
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
          className="mb-6 rounded-card bg-brick-soft/40 border border-brick/30 text-ink text-sm px-4 py-3 print:hidden"
        >
          {lockError}
        </div>
      )}

      {isLoading || !summary ? (
        <OverviewSkeleton />
      ) : (
        <>
          <CycleStatementView
            summary={summary}
            messName={user?.mess?.name}
            currentUserId={user?.id}
            loading={isFetching}
          />
          <CycleMealRateChart />
        </>
      )}
    </div>
  );
}
