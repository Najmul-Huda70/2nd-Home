"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiRequestError, notifyDemoReadOnly } from "@/lib/api";
import { useIsMobile } from "@/lib/useIsMobile";
import { useCurrentUser } from "@/components/CurrentUserContext";
import CycleHeaderMeta from "@/components/CycleHeaderMeta";
import type { MemberPointRow } from "@/components/MealMatrixTable";
import type { MealMatrixResponse } from "@/lib/types";

const MealMatrixTable = dynamic(() => import("@/components/MealMatrixTable"), {
  loading: () => (
    <div
      className="h-72 rounded-card border border-paper-line bg-white/50 animate-pulse"
      aria-hidden="true"
    />
  ),
});

const MobileMealHistoryView = dynamic(
  () => import("@/components/MobileMemberHistory").then((m) => m.MobileMealHistoryView),
  {
    loading: () => (
      <div
        className="h-72 rounded-card border border-paper-line bg-white/50 animate-pulse"
        aria-hidden="true"
      />
    ),
  }
);

export default function MealsPage() {
  const { user } = useCurrentUser();
  const isManager = user?.role === "MANAGER";
  const isMobile = useIsMobile();
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);

  const {
    data: matrix = null,
    isFetching: loading,
    error: queryError,
  } = useQuery({
    queryKey: ["meals-matrix", "current"],
    queryFn: () => api.get<MealMatrixResponse>("/meals/matrix"),
    enabled: Boolean(user),
  });

  const error =
    actionError ??
    (queryError
      ? queryError instanceof ApiRequestError
        ? queryError.message
        : "Couldn't load meals."
      : null);

  const invalidateMealQueries = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["meals-matrix"] }),
      queryClient.invalidateQueries({ queryKey: ["summary"] }),
      queryClient.invalidateQueries({ queryKey: ["cycle-records"] }),
    ]);
  }, [queryClient]);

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
      const pts = Number(m.points);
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
    if (user?.isDemo) {
      notifyDemoReadOnly();
      throw new Error("Demo account");
    }
    setActionError(null);
    try {
      await api.post("/meals/date", { date });
      await invalidateMealQueries();
    } catch (err) {
      setActionError(err instanceof ApiRequestError ? err.message : "Couldn't add date.");
      throw err;
    }
  }

  async function handleSaveEdits(
    updatesByDate: Array<{ date: string; entries: Array<{ userId: string; points: number }> }>
  ) {
    if (user?.isDemo) {
      notifyDemoReadOnly();
      throw new Error("Demo account");
    }
    setActionError(null);
    try {
      await Promise.all(
        updatesByDate.map((u) => api.put("/meals/date", { date: u.date, entries: u.entries }))
      );
      await invalidateMealQueries();
    } catch (err) {
      setActionError(err instanceof ApiRequestError ? err.message : "Couldn't save changes.");
      throw err;
    }
  }

  async function handleDeleteDate(date: string) {
    if (user?.isDemo) {
      notifyDemoReadOnly();
      return;
    }
    setActionError(null);
    try {
      await api.delete(`/meals/date/${date}`);
      await invalidateMealQueries();
    } catch (err) {
      setActionError(err instanceof ApiRequestError ? err.message : "Couldn't delete date.");
    }
  }

  return (
    <div>
      <header className="mb-6">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted mb-1">Meals</p>
          <h1 className="font-display text-3xl text-ink">Meal point ledger</h1>
          {matrix && (
            <CycleHeaderMeta
              cycleNumber={matrix.cycle.cycleNumber}
              managerName={matrix.cycle.manager?.name}
              startDate={matrix.cycle.startDate}
              endDate={matrix.cycle.endDate}
              isClosed={matrix.cycle.status === "CLOSED"}
            />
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
      ) : isMobile && !isManager ? (
        <MobileMealHistoryView rows={rows} dates={dates} currentUserId={user.id} />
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
