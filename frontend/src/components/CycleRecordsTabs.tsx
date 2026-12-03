"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, ApiRequestError } from "@/lib/api";
import { useIsMobile } from "@/lib/useIsMobile";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  MobileDepositHistoryView,
  MobileMealHistoryView,
} from "@/components/MobileMemberHistory";
import {
  buildDepositData,
  buildMealData,
} from "@/lib/cycleRecords";
import type { DepositMatrixResponse, Expense, MealMatrixResponse, MemberBalance } from "@/lib/types";

function TabPanelSkeleton({ label }: { label?: string }) {
  return (
    <Card className="pl-6 sm:pl-8 pr-5 sm:pr-6 py-6 min-h-[320px] space-y-3" aria-busy="true">
      <div className="flex items-center justify-between">
        <div className="h-3.5 w-36 rounded bg-paper-line/70 animate-pulse" />
        {label && <span className="text-xs text-muted">{label}</span>}
      </div>
      <div className="h-9 w-full rounded bg-paper-line/40 animate-pulse" />
      <div className="h-9 w-full rounded bg-paper-line/40 animate-pulse" />
      <div className="h-9 w-full rounded bg-paper-line/40 animate-pulse" />
      <div className="h-9 w-full rounded bg-paper-line/40 animate-pulse" />
    </Card>
  );
}

const MemberBalanceTable = dynamic(() => import("@/components/MemberBalanceTable"), {
  loading: () => <TabPanelSkeleton />,
});
const MealMatrixTable = dynamic(() => import("@/components/MealMatrixTable"), {
  loading: () => <TabPanelSkeleton />,
});
const DepositMatrixTable = dynamic(() => import("@/components/DepositMatrixTable"), {
  loading: () => <TabPanelSkeleton />,
});

type TabKey = "balances" | "meals" | "expenses" | "deposits";

function money(n: number) {
  return `৳${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

interface CycleRecordsTabsProps {
  cycleId: string;
  cycleNumber: number;
  currentUserId: string;
  members: MemberBalance[];
}

export default function CycleRecordsTabs({
  cycleId,
  cycleNumber,
  currentUserId,
  members,
}: CycleRecordsTabsProps) {
  const [tab, setTab] = useState<TabKey>("balances");
  const isMobile = useIsMobile();

  const mealsQuery = useQuery({
    queryKey: ["cycle-records", "meals", cycleId],
    queryFn: () => api.get<MealMatrixResponse>(`/meals/matrix?cycleId=${cycleId}`),
    enabled: Boolean(cycleId) && tab === "meals",
  });

  const expensesQuery = useQuery({
    queryKey: ["cycle-records", "expenses", cycleId],
    queryFn: () => api.get<Expense[]>(`/expenses?cycleId=${cycleId}`),
    enabled: Boolean(cycleId) && tab === "expenses",
  });

  const depositsQuery = useQuery({
    queryKey: ["cycle-records", "deposits", cycleId],
    queryFn: () => api.get<DepositMatrixResponse>(`/deposits/matrix?cycleId=${cycleId}`),
    enabled: Boolean(cycleId) && tab === "deposits",
  });

  const mealMatrix = mealsQuery.data;
  const expenses = expensesQuery.data;
  const depositMatrix = depositsQuery.data;

  const activeQuery =
    tab === "meals"
      ? mealsQuery
      : tab === "expenses"
        ? expensesQuery
        : tab === "deposits"
          ? depositsQuery
          : null;
  const loading = activeQuery ? activeQuery.isLoading : false;
  const error = activeQuery?.error
    ? activeQuery.error instanceof ApiRequestError
      ? activeQuery.error.message
      : "Could not load cycle records."
    : null;

  const mealData = useMemo(() => buildMealData(mealMatrix), [mealMatrix]);

  const depositData = useMemo(() => buildDepositData(depositMatrix), [depositMatrix]);

  const expenseTotal = useMemo(
    () => (expenses ?? []).reduce((sum, e) => sum + e.amount, 0),
    [expenses]
  );

  const noop = async () => {};

  return (
    <section aria-labelledby="cycle-records-heading" className="mt-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <h2 id="cycle-records-heading" className="text-xs uppercase tracking-widest text-muted">
          Cycle #{cycleNumber} records
        </h2>

        <div
          role="tablist"
          aria-label="Cycle ledger records"
          className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto rounded-card border border-paper-line bg-white/70 p-1 gap-1"
        >
          {(
            [
              { key: "balances", label: "Balances" },
              { key: "meals", label: "Meals" },
              { key: "expenses", label: "Expenses" },
              { key: "deposits", label: "Deposits" },
            ] as const
          ).map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setTab(item.key)}
                className={`px-3.5 py-2 sm:py-1.5 rounded text-xs font-medium transition-colors cursor-pointer text-center ${
                  active
                    ? "bg-teal-deep text-paper shadow-sm"
                    : "text-muted hover:text-ink hover:bg-paper-warm/50"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="min-h-[320px]">
        {error && (
          <div
            role="alert"
            className="mb-4 rounded-card bg-brick-soft/40 border border-brick/30 text-ink text-sm px-4 py-3"
          >
            {error}
          </div>
        )}

        {loading && <TabPanelSkeleton label={`Loading ${tab}…`} />}

        {tab === "balances" && (
        <MemberBalanceTable
          key={`balances-${cycleId}`}
          cycleNumber={cycleNumber}
          members={members}
        />
      )}

      {!loading && tab === "meals" && mealMatrix && (
        isMobile ? (
          <MobileMealHistoryView
            rows={mealData.rows}
            dates={mealData.dates}
            currentUserId={currentUserId}
          />
        ) : (
          <MealMatrixTable
            key={`overview-meals-${cycleId}`}
            cycleNumber={mealMatrix.cycle.cycleNumber}
            isCycleOpen={false}
            isManager={false}
            currentUserId={currentUserId}
            dates={mealData.dates}
            rows={mealData.rows}
            dailyTotals={mealData.dailyTotals}
            grandTotal={mealData.grandTotal}
            onSaveEdits={noop}
            onAddDate={noop}
            onDeleteDate={noop}
          />
        )
      )}

      {!loading && tab === "expenses" && expenses && (
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 px-5 sm:px-6">
            <CardTitle>Bazaar &amp; bills</CardTitle>
            <span className="font-mono text-sm font-semibold text-ink tabular-nums">
              Total {money(expenseTotal)}
            </span>
          </CardHeader>
          <CardContent className="p-0">
            {expenses.length === 0 ? (
              <p className="px-5 sm:px-6 pb-6 text-sm text-muted">
                No expenses logged in this cycle.
              </p>
            ) : (
              <>
                {/* Mobile stacked expense cards */}
                <div className="sm:hidden divide-y divide-paper-line/70 px-5 pb-2">
                  {expenses.map((e) => (
                    <div key={e.id} className="py-3 space-y-1">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-medium text-ink truncate">
                          {e.recordedBy?.name || "—"}
                        </span>
                        <span className="font-mono text-sm font-semibold text-ink tabular-nums whitespace-nowrap">
                          {money(e.amount)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs text-muted">
                        <span className="truncate">{e.description || "—"}</span>
                        <span className="font-mono whitespace-nowrap">
                          {new Date(e.date).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Tablet & Desktop expenses table */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-y border-paper-line text-left text-xs uppercase tracking-wider text-muted bg-paper-warm/40">
                        <th className="pl-8 pr-4 py-2.5 font-medium">Date</th>
                        <th className="px-4 py-2.5 font-medium">Member</th>
                        <th className="px-4 py-2.5 font-medium">Note</th>
                        <th className="pl-4 pr-6 py-2.5 font-medium text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {expenses.map((e) => (
                        <tr key={e.id} className="border-b border-paper-line/60 last:border-b-0">
                          <td className="pl-8 pr-4 py-3 font-mono text-xs text-muted whitespace-nowrap">
                            {new Date(e.date).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-3 text-ink whitespace-nowrap">
                            {e.recordedBy?.name || "—"}
                          </td>
                          <td className="px-4 py-3 text-muted">{e.description || "—"}</td>
                          <td className="pl-4 pr-6 py-3 font-mono text-right font-medium text-ink whitespace-nowrap">
                            {money(e.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {!loading && tab === "deposits" && depositMatrix && (
        isMobile ? (
          <MobileDepositHistoryView
            rows={depositData.rows}
            columnsList={depositData.columnsList}
            currentUserId={currentUserId}
          />
        ) : (
          <DepositMatrixTable
            key={`overview-deposits-${cycleId}`}
            cycleNumber={depositMatrix.cycle.cycleNumber}
            isCycleOpen={false}
            isManager={false}
            currentUserId={currentUserId}
            openingTotal={depositData.openingTotal}
            columnsList={depositData.columnsList}
            rows={depositData.rows}
            columnTotals={depositData.columnTotals}
            grandTotal={depositData.grandTotal}
            onAddColumn={noop}
            onSaveEdits={noop}
            onDeleteColumn={noop}
          />
        )
      )}
      </div>
    </section>
  );
}
