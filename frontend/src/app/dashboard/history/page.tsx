"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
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
  const [selectedCycleId, setSelectedCycleId] = useState("");

  const { data: cycles = [], isFetched: cyclesLoaded } = useQuery({
    queryKey: ["cycles", "closed"],
    queryFn: async () => {
      const list = await api.get<MessCycle[]>("/summary/cycles");
      return list.filter((c) => c.status === "CLOSED");
    },
  });

  const cycleId =
    selectedCycleId && cycles.some((c) => c.id === selectedCycleId)
      ? selectedCycleId
      : (cycles[0]?.id ?? "");

  const { data: summary, isFetching } = useQuery({
    queryKey: ["summary", cycleId],
    queryFn: () => api.get<MessSummary>(`/summary?cycleId=${cycleId}`),
    enabled: Boolean(cycleId),
  });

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
                onChange={setSelectedCycleId}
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
              loading={isFetching}
              showRecords
            />
          )}
        </>
      )}
    </div>
  );
}
