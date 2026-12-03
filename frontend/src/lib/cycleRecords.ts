import type { DepositMatrixResponse, MealMatrixResponse } from "@/lib/types";
import {
  OPENING_COL_KEY,
  type DepositCellData,
  type MemberDepositRow,
} from "@/components/DepositMatrixTable";
import type { MemberPointRow } from "@/components/MealMatrixTable";

export interface MealSummaryByMember {
  userId: string;
  name: string;
  breakfast: number;
  lunch: number;
  dinner: number;
  total: number;
}

export function buildMealData(mealMatrix: MealMatrixResponse | undefined) {
  if (!mealMatrix) {
    return {
      dates: [] as string[],
      rows: [] as MemberPointRow[],
      dailyTotals: {} as Record<string, number>,
      grandTotal: 0,
      memberBreakdown: [] as MealSummaryByMember[],
      totalsBld: { breakfast: 0, lunch: 0, dinner: 0, total: 0 },
    };
  }

  const dateSet = new Set<string>();
  const pointsLookup = new Map<string, Record<string, number>>();
  const bldLookup = new Map<string, { breakfast: number; lunch: number; dinner: number }>();

  for (const m of mealMatrix.meals) {
    const d = m.date.slice(0, 10);
    dateSet.add(d);
    const userMap = pointsLookup.get(m.userId) ?? {};
    const b = Number(m.breakfast);
    const l = Number(m.lunch);
    const dn = Number(m.dinner);
    const pts = b + l + dn;
    userMap[d] = Math.round(((userMap[d] ?? 0) + pts) * 100) / 100;
    pointsLookup.set(m.userId, userMap);

    const prevBld = bldLookup.get(m.userId) ?? { breakfast: 0, lunch: 0, dinner: 0 };
    bldLookup.set(m.userId, {
      breakfast: Math.round((prevBld.breakfast + b) * 100) / 100,
      lunch: Math.round((prevBld.lunch + l) * 100) / 100,
      dinner: Math.round((prevBld.dinner + dn) * 100) / 100,
    });
  }

  const sortedDates = Array.from(dateSet).sort((a, b) => b.localeCompare(a));
  const totalsByDate: Record<string, number> = {};
  for (const d of sortedDates) totalsByDate[d] = 0;

  let totalAll = 0;
  const totalsBld = { breakfast: 0, lunch: 0, dinner: 0, total: 0 };

  const memberRows: MemberPointRow[] = mealMatrix.members.map((member) => {
    const pointsByDate = pointsLookup.get(member.id) ?? {};
    let memberTotal = 0;
    for (const d of sortedDates) {
      const val = pointsByDate[d] ?? 0;
      memberTotal += val;
      totalsByDate[d] = (totalsByDate[d] ?? 0) + val;
    }
    memberTotal = Math.round(memberTotal * 100) / 100;
    totalAll = Math.round((totalAll + memberTotal) * 100) / 100;
    return {
      userId: member.id,
      name: member.name,
      role: member.role,
      pointsByDate,
      total: memberTotal,
    };
  });

  const memberBreakdown: MealSummaryByMember[] = mealMatrix.members.map((member) => {
    const bld = bldLookup.get(member.id) ?? { breakfast: 0, lunch: 0, dinner: 0 };
    const total = Math.round((bld.breakfast + bld.lunch + bld.dinner) * 100) / 100;
    totalsBld.breakfast = Math.round((totalsBld.breakfast + bld.breakfast) * 100) / 100;
    totalsBld.lunch = Math.round((totalsBld.lunch + bld.lunch) * 100) / 100;
    totalsBld.dinner = Math.round((totalsBld.dinner + bld.dinner) * 100) / 100;
    totalsBld.total = Math.round((totalsBld.total + total) * 100) / 100;
    return {
      userId: member.id,
      name: member.name,
      breakfast: bld.breakfast,
      lunch: bld.lunch,
      dinner: bld.dinner,
      total,
    };
  });

  return {
    dates: sortedDates,
    rows: memberRows,
    dailyTotals: totalsByDate,
    grandTotal: totalAll,
    memberBreakdown,
    totalsBld,
  };
}

export function buildDepositData(depositMatrix: DepositMatrixResponse | undefined) {
  if (!depositMatrix) {
    return {
      columnsList: [] as string[],
      rows: [] as MemberDepositRow[],
      columnTotals: {} as Record<string, number>,
      openingTotal: 0,
      grandTotal: 0,
    };
  }

  const colOrder: string[] = [];
  const colSet = new Set<string>();
  const cellLookup = new Map<string, Record<string, DepositCellData>>();

  for (const d of depositMatrix.deposits) {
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

  colOrder.reverse();

  const totalsByCol: Record<string, number> = {};
  for (const col of colOrder) totalsByCol[col] = 0;

  const openingMap = depositMatrix.openingBalances ?? {};
  const showOpening =
    depositMatrix.cycle.cycleNumber > 1 && Object.keys(openingMap).length > 0;
  const allColumns = showOpening ? [...colOrder, OPENING_COL_KEY] : colOrder;

  let totalOpening = 0;
  let totalAll = 0;

  const memberRows: MemberDepositRow[] = depositMatrix.members.map((member) => {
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
}
