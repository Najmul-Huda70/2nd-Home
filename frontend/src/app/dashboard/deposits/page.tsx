"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiRequestError, notifyDemoReadOnly } from "@/lib/api";
import { useIsMobile } from "@/lib/useIsMobile";
import { useCurrentUser } from "@/components/CurrentUserContext";
import CycleHeaderMeta from "@/components/CycleHeaderMeta";
import {
  OPENING_COL_KEY,
  type DepositCellData,
  type MemberDepositRow,
} from "@/components/DepositMatrixTable";
import type { DepositMatrixResponse } from "@/lib/types";

const DepositMatrixTable = dynamic(() => import("@/components/DepositMatrixTable"), {
  loading: () => (
    <div
      className="h-72 rounded-card border border-paper-line bg-white/50 animate-pulse"
      aria-hidden="true"
    />
  ),
});

const MobileDepositHistoryView = dynamic(
  () => import("@/components/MobileMemberHistory").then((m) => m.MobileDepositHistoryView),
  {
    loading: () => (
      <div
        className="h-72 rounded-card border border-paper-line bg-white/50 animate-pulse"
        aria-hidden="true"
      />
    ),
  }
);

export default function DepositsPage() {
  const { user } = useCurrentUser();
  const isManager = user?.role === "MANAGER";
  const isMobile = useIsMobile();
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: matrix = null, error: queryError } = useQuery({
    queryKey: ["deposits-matrix", "current"],
    queryFn: () => api.get<DepositMatrixResponse>("/deposits/matrix"),
    enabled: Boolean(user),
  });

  const error =
    actionError ??
    (queryError
      ? queryError instanceof ApiRequestError
        ? queryError.message
        : "Couldn't load deposits."
      : null);

  const invalidateDepositQueries = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["deposits-matrix"] }),
      queryClient.invalidateQueries({ queryKey: ["summary"] }),
      queryClient.invalidateQueries({ queryKey: ["cycle-records"] }),
    ]);
  }, [queryClient]);

  const { columnsList, rows, columnTotals, openingTotal, grandTotal } = useMemo(() => {
    if (!matrix) {
      return {
        columnsList: [] as string[],
        rows: [] as MemberDepositRow[],
        columnTotals: {} as Record<string, number>,
        openingTotal: 0,
        hasOpening: false,
        grandTotal: 0,
      };
    }

    const colOrder: string[] = [];
    const colSet = new Set<string>();
    const cellLookup = new Map<string, Record<string, DepositCellData>>();

    for (const d of matrix.deposits) {
      const col = d.columnName || "Cash 1";
      if (!colSet.has(col)) {
        colSet.add(col);
        colOrder.push(col);
      }
      const map = cellLookup.get(d.userId) ?? {};
      const existing = map[col];
      map[col] = {
        amount: (existing?.amount ?? 0) + d.amount,
        date: d.date,
      };
      cellLookup.set(d.userId, map);
    }

    // Show newest deposit columns first (descending order), with Opening (Cash 0) at the end
    colOrder.reverse();

    const totalsByCol: Record<string, number> = {};
    for (const col of colOrder) totalsByCol[col] = 0;

    const openingMap = matrix.openingBalances ?? {};
    const showOpening = matrix.cycle.cycleNumber > 1 && Object.keys(openingMap).length > 0;
    const allColumns = showOpening ? [...colOrder, OPENING_COL_KEY] : colOrder;
    let totalOpening = 0;
    let totalAll = 0;

    const memberRows: MemberDepositRow[] = matrix.members.map((member) => {
      const cellsByColumn = cellLookup.get(member.id) ?? {};
      const openingBalance = Math.round((openingMap[member.id] ?? 0) * 100) / 100;
      totalOpening += openingBalance;

      let memberCash = 0;
      for (const col of colOrder) {
        const amt = cellsByColumn[col]?.amount ?? 0;
        memberCash += amt;
        totalsByCol[col] = (totalsByCol[col] ?? 0) + amt;
      }
      const memberTotal = Math.round((openingBalance + memberCash) * 100) / 100;
      totalAll += memberTotal;
      return {
        userId: member.id,
        name: member.name,
        role: member.role,
        openingBalance,
        cellsByColumn,
        total: memberTotal,
      };
    });

    return {
      columnsList: allColumns,
      rows: memberRows,
      columnTotals: totalsByCol,
      openingTotal: Math.round(totalOpening * 100) / 100,
      grandTotal: Math.round(totalAll * 100) / 100,
    };
  }, [matrix]);

  async function handleAddColumn(columnName: string) {
    if (user?.isDemo) {
      notifyDemoReadOnly();
      throw new Error("Demo account");
    }
    setActionError(null);
    try {
      await api.post("/deposits/column", { columnName });
      await invalidateDepositQueries();
    } catch (err) {
      setActionError(err instanceof ApiRequestError ? err.message : "Couldn't add column.");
      throw err;
    }
  }

  async function handleSaveEdits(
    renames: Array<{ from: string; to: string }>,
    updates: Array<{ userId: string; columnName: string; amount: number }>
  ) {
    if (user?.isDemo) {
      notifyDemoReadOnly();
      throw new Error("Demo account");
    }
    setActionError(null);
    try {
      await api.put("/deposits/matrix", { renames, updates });
      await invalidateDepositQueries();
    } catch (err) {
      setActionError(
        err instanceof ApiRequestError ? err.message : "Couldn't save deposit changes."
      );
      throw err;
    }
  }

  async function handleDeleteColumn(columnName: string) {
    if (user?.isDemo) {
      notifyDemoReadOnly();
      return;
    }
    setActionError(null);
    try {
      await api.delete(`/deposits/column/${encodeURIComponent(columnName)}`);
      await invalidateDepositQueries();
    } catch (err) {
      setActionError(err instanceof ApiRequestError ? err.message : "Couldn't delete column.");
    }
  }

  return (
    <div>
      <header className="mb-6">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted mb-1">Deposits</p>
          <h1 className="font-display text-3xl text-ink">Deposit ledger</h1>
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
        <p className="text-muted text-sm">Loading deposit ledger…</p>
      ) : isMobile && !isManager ? (
        <MobileDepositHistoryView
          rows={rows}
          columnsList={columnsList}
          currentUserId={user.id}
        />
      ) : (
        <DepositMatrixTable
          key={matrix.cycle.id}
          cycleNumber={matrix.cycle.cycleNumber}
          isCycleOpen={matrix.cycle.status === "OPEN"}
          isManager={isManager}
          currentUserId={user.id}
          openingTotal={openingTotal}
          columnsList={columnsList}
          rows={rows}
          columnTotals={columnTotals}
          grandTotal={grandTotal}
          onAddColumn={handleAddColumn}
          onSaveEdits={handleSaveEdits}
          onDeleteColumn={handleDeleteColumn}
        />
      )}
    </div>
  );
}
