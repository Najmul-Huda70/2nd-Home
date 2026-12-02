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
        <CardHeader>
          <CardTitle id="member-balances-heading">Every member&apos;s balance</CardTitle>
        </CardHeader>
        <div
          className="overflow-x-auto pl-2 focus:outline-hidden"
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
                  Opening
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
            <tbody className="font-mono">
              {members.map((m) => (
                <tr key={m.userId} className="border-b border-paper-line last:border-0">
                  <td className="pl-6 pr-3 py-3 font-body">{m.name}</td>
                  <td className="px-3 py-3 text-right text-muted">{money(m.openingBalance)}</td>
                  <td className="px-3 py-3 text-right">{m.meals}</td>
                  <td className="px-3 py-3 text-right">{money(m.totalCost)}</td>
                  <td className="px-3 py-3 text-right">{money(m.deposit)}</td>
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
