"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
import { useCurrentUser } from "@/components/CurrentUserContext";
import MealMatrixTable, { type MemberPointRow } from "@/components/MealMatrixTable";
import type { MealMatrixResponse } from "@/lib/types";

export default function MealsPage() {
  const { user } = useCurrentUser();
  const isManager = user?.role === "MANAGER";

  const [matrix, setMatrix] = useState<MealMatrixResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMatrix = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<MealMatrixResponse>("/meals/matrix");
      setMatrix(data);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't load meals.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadMatrix();
  }, [user, loadMatrix]);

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

  async function handleAddDate(date: string) {
    setError(null);
    try {
      await api.post("/meals/date", { date });
      await loadMatrix();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't add date.");
      throw err;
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
      await loadMatrix();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't save changes.");
      throw err;
    }
  }

  async function handleDeleteDate(date: string) {
    setError(null);
    try {
      await api.delete(`/meals/date/${date}`);
      await loadMatrix();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't delete date.");
    }
  }

  return (
    <div>
      <header className="mb-6">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted mb-1">Meals</p>
          <h1 className="font-display text-3xl text-ink">Meal point ledger</h1>
          {matrix && (
            <p className="text-xs font-mono text-muted mt-1.5">
              Cycle #{matrix.cycle.cycleNumber}
              {matrix.cycle.label ? ` — ${matrix.cycle.label}` : ""} ·{" "}
              {new Date(matrix.cycle.startDate).toLocaleDateString()} –{" "}
              {matrix.cycle.endDate
                ? new Date(matrix.cycle.endDate).toLocaleDateString()
                : "Present"}
            </p>
          )}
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

      {!matrix || !user ? (
        <p className="text-muted text-sm">Loading meal point ledger…</p>
      ) : (
        <div className={loading ? "opacity-80 transition-opacity" : undefined}>
          <MealMatrixTable
            key={matrix.cycle.id}
            cycleNumber={matrix.cycle.cycleNumber}
            isCycleOpen={matrix.cycle.status === "OPEN"}
            isManager={isManager}
            currentUserId={user.id}
            dates={dates}
            rows={rows}
            dailyTotals={dailyTotals}
            grandTotal={grandTotal}
            onSaveEdits={handleSaveEdits}
            onAddDate={handleAddDate}
            onDeleteDate={handleDeleteDate}
          />
        </div>
      )}
    </div>
  );
}
