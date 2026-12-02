"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
import { useCurrentUser } from "@/components/CurrentUserContext";
import DepositMatrixTable, {
  OPENING_COL_KEY,
  type DepositCellData,
  type MemberDepositRow,
} from "@/components/DepositMatrixTable";
import type { DepositMatrixResponse } from "@/lib/types";

export default function DepositsPage() {
  const { user } = useCurrentUser();
  const isManager = user?.role === "MANAGER";

  const [matrix, setMatrix] = useState<DepositMatrixResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadMatrix = useCallback(async () => {
    setError(null);
    try {
      const data = await api.get<DepositMatrixResponse>("/deposits/matrix");
      setMatrix(data);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't load deposits.");
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadMatrix();
  }, [user, loadMatrix]);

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
    setError(null);
    try {
      await api.post("/deposits/column", { columnName });
      await loadMatrix();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't add column.");
      throw err;
    }
  }

  async function handleSaveEdits(
    renames: Array<{ from: string; to: string }>,
    updates: Array<{ userId: string; columnName: string; amount: number }>
  ) {
    setError(null);
    try {
      await api.put("/deposits/matrix", { renames, updates });
      await loadMatrix();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't save deposit changes.");
      throw err;
    }
  }

  async function handleDeleteColumn(columnName: string) {
    setError(null);
    try {
      await api.delete(`/deposits/column/${encodeURIComponent(columnName)}`);
      await loadMatrix();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't delete column.");
    }
  }

  return (
    <div>
      <header className="mb-6">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted mb-1">Deposits</p>
          <h1 className="font-display text-3xl text-ink">Deposit ledger</h1>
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
        <p className="text-muted text-sm">Loading deposit ledger…</p>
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
