"use client";

import { memo } from "react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import type { MemberBalance } from "@/lib/types";

function money(n: number) {
  return `৳${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

interface MemberBalanceTableProps {
  cycleNumber: number;
  members: MemberBalance[];
}

function MemberBalanceTable({ cycleNumber, members }: MemberBalanceTableProps) {
  return (
    <section aria-labelledby="member-balances-heading">
      <Card className="overflow-hidden">
        <CardHeader className="px-5 sm:px-6">
          <CardTitle id="member-balances-heading">Every member&apos;s balance</CardTitle>
        </CardHeader>

        {/* Mobile card list (no horizontal scroll on narrow screens) */}
        <div className="sm:hidden divide-y divide-paper-line px-4 pb-2">
          {members.map((m) => (
            <div key={m.userId} className="py-3.5 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span className="font-body font-medium text-ink truncate">{m.name}</span>
                <span
                  className={`font-mono text-sm font-semibold tabular-nums whitespace-nowrap ${
                    m.balance >= 0 ? "text-teal-deep" : "text-brick"
                  }`}
                >
                  {money(m.balance)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-muted">
                    Meals
                  </span>
                  <span className="font-mono text-ink tabular-nums">{m.meals}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-muted">
                    Cost
                  </span>
                  <span className="font-mono text-ink tabular-nums">{money(m.totalCost)}</span>
                </div>
                <div className="text-right">
                  <span className="block text-[10px] uppercase tracking-wider text-muted">
                    Deposit
                  </span>
                  <span className="font-mono text-ink tabular-nums">
                    {money(m.openingBalance + m.deposit)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Tablet & Desktop ledger table */}
        <div
          className="hidden sm:block overflow-x-auto pl-2 focus:outline-hidden"
          tabIndex={0}
          role="region"
          aria-label="Member balances table"
        >
          <table className="w-full text-sm min-w-[540px]">
            <caption className="sr-only">
              Member meal counts, costs, deposits, and closing balances for Cycle #{cycleNumber}
            </caption>
            <thead>
              <tr className="text-left text-muted border-b border-paper-line">
                <th scope="col" className="pl-6 pr-3 py-2.5 font-medium">
                  Member
                </th>
                <th scope="col" className="px-3 py-2.5 font-medium text-right">
                  Meals
                </th>
                <th scope="col" className="px-3 py-2.5 font-medium text-right">
                  Cost
                </th>
                <th scope="col" className="px-3 py-2.5 font-medium text-right">
                  Deposit
                </th>
                <th scope="col" className="pl-3 pr-6 py-2.5 font-medium text-right">
                  Balance
                </th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {members.map((m) => (
                <tr key={m.userId} className="border-b border-paper-line last:border-0">
                  <td className="pl-6 pr-3 py-3 font-body">{m.name}</td>
                  <td className="px-3 py-3 text-right">{m.meals}</td>
                  <td className="px-3 py-3 text-right">{money(m.totalCost)}</td>
                  <td className="px-3 py-3 text-right">
                    {money(m.openingBalance + m.deposit)}
                  </td>
                  <td
                    className={`pl-3 pr-6 py-3 text-right font-medium ${
                      m.balance >= 0 ? "text-teal-deep" : "text-brick"
                    }`}
                  >
                    {money(m.balance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </section>
  );
}

export default memo(MemberBalanceTable);
