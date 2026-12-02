"use client";

import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { api } from "@/lib/api";
import { useCurrentUser } from "@/components/CurrentUserContext";
import CycleSelect from "@/components/CycleSelect";
import CycleStatementView from "@/components/CycleStatementView";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ActionTooltip } from "@/components/ui/tooltip";
import type { MessCycle, MessSummary } from "@/lib/types";

export default function PastCyclesPage() {
  const { user } = useCurrentUser();
  const [cycles, setCycles] = useState<MessCycle[]>([]);
  const [cyclesLoaded, setCyclesLoaded] = useState(false);
  const [cycleId, setCycleId] = useState("");
  const [summary, setSummary] = useState<MessSummary | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get<MessCycle[]>("/summary/cycles")
      .then((list) => {
        if (cancelled) return;
        const closed = list.filter((c) => c.status === "CLOSED");
        setCycles(closed);
        if (closed.length > 0) {
          setCycleId(closed[0].id);
        }
      })
      .finally(() => {
        if (!cancelled) setCyclesLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!cycleId) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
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

  return (
    <div>
      <header className="flex flex-wrap items-start justify-between gap-4 mb-6 print:hidden">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted mb-1">Archive</p>
          <h1 className="font-display text-3xl text-ink">Past cycles</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {summary && (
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
          )}
        </div>
      </header>

      {cyclesLoaded && cycles.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <p className="text-sm text-ink font-medium">No past cycles yet</p>
            <p className="text-xs text-muted mt-1">
              Once a cycle is closed, its full settlement statement, meals, expenses, and deposits
              will appear here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div aria-live="polite" className="mb-6 min-h-[44px] print:hidden">
            {cycles.length > 0 ? (
              <CycleSelect
                cycles={cycles}
                value={cycleId}
                onChange={setCycleId}
                className="w-full h-11 px-4 text-sm bg-turmeric-soft/40 border-turmeric-deep/30"
              />
            ) : (
              <div className="h-11 w-full rounded-card border border-paper-line bg-white/60 animate-pulse" />
            )}
          </div>

          {!summary ? (
            <p className="text-sm text-muted">Loading cycle archive…</p>
          ) : (
            <CycleStatementView
              summary={summary}
              messName={user?.mess?.name}
              currentUserId={user?.id}
              loading={loading}
            />
          )}
        </>
      )}
    </div>
  );
}
