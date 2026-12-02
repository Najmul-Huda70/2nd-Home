"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { api, ApiRequestError } from "@/lib/api";
import { useCurrentUser } from "@/components/CurrentUserContext";
import CycleSelect from "@/components/CycleSelect";
import MealMatrixTable, { type MemberPointRow } from "@/components/MealMatrixTable";
import { Button } from "@/components/ui/button";
import { ActionTooltip } from "@/components/ui/tooltip";
import type { MealMatrixResponse, MessCycle } from "@/lib/types";

function today() {
  return new Date().toISOString().slice(0, 10);
}

export default function MealsPage() {
  const { user } = useCurrentUser();
  const isManager = user?.role === "MANAGER";

  const [cycles, setCycles] = useState<MessCycle[]>([]);
  const [cycleId, setCycleId] = useState("");
  const [matrix, setMatrix] = useState<MealMatrixResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newDate, setNewDate] = useState(today());
  const [addingDate, setAddingDate] = useState(false);

  const loadMatrix = useCallback(async (targetCycleId: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<MealMatrixResponse>(
        targetCycleId ? `/meals/matrix?cycleId=${targetCycleId}` : "/meals/matrix"
      );
      setMatrix(data);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't load meals.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    api.get<MessCycle[]>("/summary/cycles").then((list) => {
      setCycles(list);
      const activeId = list.find((c) => c.status === "OPEN")?.id ?? list[0]?.id ?? "";
      setCycleId(activeId);
    });
  }, []);

  useEffect(() => {
    if (!user || !cycleId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadMatrix(cycleId);
  }, [cycleId, user, loadMatrix]);

  const { dates, rows, dailyTotals, grandTotal } = useMemo(() => {
    if (!matrix) {
      return {
        dates: [] as string[],
        rows: [] as MemberPointRow[],
        dailyTotals: {} as Record<string, number>,
        grandTotal: 0,
      };
    }

    const dateSet = new Set<string>();
    const pointsLookup = new Map<string, Record<string, number>>();

    for (const m of matrix.meals) {
      const d = m.date.slice(0, 10);
      dateSet.add(d);
      const userMap = pointsLookup.get(m.userId) ?? {};
      const pts = Number(m.breakfast) + Number(m.lunch) + Number(m.dinner);
      userMap[d] = Math.round(((userMap[d] ?? 0) + pts) * 100) / 100;
      pointsLookup.set(m.userId, userMap);
    }

    const sortedDates = Array.from(dateSet).sort((a, b) => b.localeCompare(a));

    const totalsByDate: Record<string, number> = {};
    for (const d of sortedDates) totalsByDate[d] = 0;

    let totalAll = 0;
    const memberRows: MemberPointRow[] = matrix.members.map((member) => {
      const pointsByDate = pointsLookup.get(member.id) ?? {};
      let memberTotal = 0;
      for (const d of sortedDates) {
        const val = pointsByDate[d] ?? 0;
        memberTotal += val;
        totalsByDate[d] = (totalsByDate[d] ?? 0) + val;
      }
      totalAll += memberTotal;
      return {
        userId: member.id,
        name: member.name,
        role: member.role,
        pointsByDate,
        total: memberTotal,
      };
    });

    return {
      dates: sortedDates,
      rows: memberRows,
      dailyTotals: totalsByDate,
      grandTotal: totalAll,
    };
  }, [matrix]);

  async function handleAddDateRow(e: React.FormEvent) {
    e.preventDefault();
    if (!newDate) return;
    setAddingDate(true);
    setError(null);
    try {
      await api.post("/meals/date", { date: newDate });
      await loadMatrix(cycleId);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't add date.");
    } finally {
      setAddingDate(false);
    }
  }

  async function handleSaveEdits(
    updatesByDate: Array<{ date: string; entries: Array<{ userId: string; points: number }> }>
  ) {
    setError(null);
    try {
      await Promise.all(
        updatesByDate.map((u) => api.put("/meals/date", { date: u.date, entries: u.entries }))
      );
      await loadMatrix(cycleId);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't save changes.");
      throw err;
    }
  }

  async function handleDeleteDate(date: string) {
    setError(null);
    try {
      await api.delete(`/meals/date/${date}`);
      await loadMatrix(cycleId);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't delete date.");
    }
  }

  const selectedCycle = cycles.find((c) => c.id === cycleId);
  const isCycleOpen = selectedCycle?.status !== "CLOSED";

  return (
    <div>
      <header className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted mb-1">Meals</p>
          <h1 className="font-display text-3xl text-ink">Meal point ledger</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isManager && isCycleOpen && (
            <form onSubmit={handleAddDateRow} className="flex items-center gap-1.5">
              <input
                type="date"
                aria-label="New meal date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="h-9 rounded-card border border-paper-line bg-white/70 px-3 text-sm font-mono text-ink"
              />
              <ActionTooltip label="Add date column (0 points)">
                <Button
                  type="submit"
                  size="icon"
                  disabled={addingDate}
                  aria-label="Add date column"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </ActionTooltip>
            </form>
          )}
          <CycleSelect cycles={cycles} value={cycleId} onChange={setCycleId} />
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-card bg-brick-soft/40 border border-brick/30 text-ink text-sm px-4 py-3"
        >
          {error}
        </div>
      )}

      {loading || !matrix || !user ? (
        <p className="text-muted text-sm">Loading meal point ledger…</p>
      ) : (
        <MealMatrixTable
          cycleNumber={matrix.cycle.cycleNumber}
          isCycleOpen={matrix.cycle.status === "OPEN"}
          isManager={isManager}
          currentUserId={user.id}
          dates={dates}
          rows={rows}
          dailyTotals={dailyTotals}
          grandTotal={grandTotal}
          onSaveEdits={handleSaveEdits}
          onDeleteDate={handleDeleteDate}
        />
      )}
    </div>
  );
}
