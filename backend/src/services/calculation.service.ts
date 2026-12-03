import type { CycleTrendPoint, MemberBalance, MessSummary } from "@2nd-home/shared";
import prisma from "../lib/prisma.js";
import { ApiError } from "../utils/apiError.js";
import { getOrCreateActiveCycle, resolveCycle } from "./cycle.service.js";

/**
 * Cycle-based accounting:
 * Meal Rate            = Total Bazaar Expense / Total Mess Meals (in cycle)
 * User Meal Cost       = User Meals * Meal Rate
 * Shared Fixed Charges = (Rent + Salary + Utility + Other) / Approved Member Count
 * User Cost            = User Meal Cost + Shared Fixed Charges
 * User Balance         = Opening Balance + User Deposit - User Cost
 */

interface MealRow {
  userId: string;
  breakfast: number;
  lunch: number;
  dinner: number;
}

interface DepositRow {
  userId: string;
  amount: number;
}

interface MemberRow {
  id: string;
  name: string;
}

export async function getMessSummary(messId: string, cycleId?: string): Promise<MessSummary> {
  const cycle = await resolveCycle(messId, cycleId);

  const [meals, expenses, deposits, members, prevCycle] = await Promise.all([
    prisma.meal.findMany({ where: { messId, cycleId: cycle.id } }),
    prisma.expense.findMany({ where: { messId, cycleId: cycle.id } }),
    prisma.deposit.findMany({ where: { messId, cycleId: cycle.id } }),
    prisma.user.findMany({ where: { messId, status: "APPROVED" } }),
    cycle.cycleNumber > 1
      ? prisma.messCycle.findUnique({
          where: {
            messId_cycleNumber: { messId, cycleNumber: cycle.cycleNumber - 1 },
          },
        })
      : Promise.resolve(null),
  ]);

  const openingBalances = (prevCycle?.balancesJson as Record<string, number> | null) ?? {};

  const totalMeals = (meals as MealRow[]).reduce(
    (sum: number, m: MealRow) => sum + m.breakfast + m.lunch + m.dinner,
    0
  );

  const bazaarTotal = sumByType(expenses, "BAZAAR");
  const rentTotal = sumByType(expenses, "RENT");
  const utilityTotal = sumByType(expenses, "UTILITY");
  const salaryTotal = sumByType(expenses, "SALARY");
  const otherTotal = sumByType(expenses, "OTHER");

  const fixedChargesTotal = rentTotal + utilityTotal + salaryTotal + otherTotal;
  const totalExpense = bazaarTotal + fixedChargesTotal;
  const totalDeposit = (deposits as DepositRow[]).reduce(
    (sum: number, d: DepositRow) => sum + d.amount,
    0
  );

  const mealRate = totalMeals > 0 ? bazaarTotal / totalMeals : 0;
  const memberCount = members.length || 1;
  const sharedFixedChargePerMember = fixedChargesTotal / memberCount;

  const perMember = (members as MemberRow[]).map((member: MemberRow) => {
    const memberMeals = (meals as MealRow[])
      .filter((m: MealRow) => m.userId === member.id)
      .reduce((sum: number, m: MealRow) => sum + m.breakfast + m.lunch + m.dinner, 0);

    const memberDeposit = (deposits as DepositRow[])
      .filter((d: DepositRow) => d.userId === member.id)
      .reduce((sum: number, d: DepositRow) => sum + d.amount, 0);

    const openingBalance = round2(openingBalances[member.id] ?? 0);
    const mealCost = memberMeals * mealRate;
    const userCost = mealCost + sharedFixedChargePerMember;
    const balance = openingBalance + memberDeposit - userCost;

    return {
      userId: member.id,
      name: member.name,
      openingBalance,
      meals: round2(memberMeals),
      mealCost: round2(mealCost),
      sharedFixedCharge: round2(sharedFixedChargePerMember),
      totalCost: round2(userCost),
      deposit: round2(memberDeposit),
      balance: round2(balance),
    };
  });

  const totalOpeningBalance = perMember.reduce((sum, m) => sum + m.openingBalance, 0);
  const cashInHand = totalOpeningBalance + totalDeposit - totalExpense;

  return {
    cycleId: cycle.id,
    cycleNumber: cycle.cycleNumber,
    label: cycle.label,
    manager: cycle.manager,
    startDate: cycle.startDate,
    endDate: cycle.endDate,
    isClosed: cycle.status === "CLOSED",
    totalMeals: round2(totalMeals),
    bazaarTotal: round2(bazaarTotal),
    fixedChargesTotal: round2(fixedChargesTotal),
    totalExpense: round2(totalExpense),
    totalDeposit: round2(totalDeposit),
    cashInHand: round2(cashInHand),
    mealRate: round2(mealRate),
    memberCount: members.length,
    perMember,
  };
}

export async function getUserBalance(
  messId: string,
  userId: string,
  cycleId?: string
): Promise<MemberBalance | null> {
  const summary = await getMessSummary(messId, cycleId);
  const record = summary.perMember.find((p: { userId: string }) => p.userId === userId);
  return record ?? null;
}

/**
 * Closes the current OPEN cycle, snapshots closing balances for carry-forward,
 * and immediately opens the next cycle (with the same or new manager).
 */
export async function closeCurrentCycleAndStartNext(
  messId: string,
  nextManagerId?: string,
  label?: string
) {
  const activeCycle = await getOrCreateActiveCycle(messId);
  if (activeCycle.status !== "OPEN") {
    throw new ApiError(400, "Current cycle is already closed");
  }

  const summary = await getMessSummary(messId, activeCycle.id);
  const balancesJson: Record<string, number> = {};
  for (const row of summary.perMember) {
    balancesJson[row.userId] = row.balance;
  }

  const targetManagerId = nextManagerId || activeCycle.managerId;

  const [closedCycle, nextCycle] = await prisma.$transaction([
    prisma.messCycle.update({
      where: { id: activeCycle.id },
      data: {
        status: "CLOSED",
        endDate: new Date(),
        balancesJson,
      },
    }),
    prisma.messCycle.create({
      data: {
        messId,
        cycleNumber: activeCycle.cycleNumber + 1,
        managerId: targetManagerId,
        label: label?.trim() || null,
        status: "OPEN",
        startDate: new Date(),
      },
      include: { manager: { select: { id: true, name: true } } },
    }),
  ]);

  return { closedCycle, nextCycle };
}

export async function getCycleTrend(messId: string): Promise<CycleTrendPoint[]> {
  const [cycles, meals, expenses] = await Promise.all([
    prisma.messCycle.findMany({
      where: { messId },
      orderBy: { cycleNumber: "asc" },
    }),
    prisma.meal.findMany({
      where: { messId },
      select: { cycleId: true, breakfast: true, lunch: true, dinner: true },
    }),
    prisma.expense.findMany({
      where: { messId },
      select: { cycleId: true, type: true, amount: true },
    }),
  ]);

  const mealsByCycle = new Map<string, number>();
  for (const m of meals) {
    const pts = m.breakfast + m.lunch + m.dinner;
    mealsByCycle.set(m.cycleId, (mealsByCycle.get(m.cycleId) ?? 0) + pts);
  }

  const bazaarByCycle = new Map<string, number>();
  const totalCostByCycle = new Map<string, number>();
  for (const e of expenses) {
    totalCostByCycle.set(e.cycleId, (totalCostByCycle.get(e.cycleId) ?? 0) + e.amount);
    if (e.type === "BAZAAR") {
      bazaarByCycle.set(e.cycleId, (bazaarByCycle.get(e.cycleId) ?? 0) + e.amount);
    }
  }

  const nowMs = Date.now();
  return cycles.map((c) => {
    const totalMeals = round2(mealsByCycle.get(c.id) ?? 0);
    const bazaar = bazaarByCycle.get(c.id) ?? 0;
    const totalCost = round2(totalCostByCycle.get(c.id) ?? 0);
    const mealRate = totalMeals > 0 ? round2(bazaar / totalMeals) : 0;
    const endMs = c.endDate ? c.endDate.getTime() : nowMs;
    const totalDays = Math.max(1, Math.ceil((endMs - c.startDate.getTime()) / 86_400_000));

    return {
      cycleId: c.id,
      cycleNumber: c.cycleNumber,
      label: c.label,
      status: c.status,
      totalDays,
      mealRate,
      totalCost,
      totalMeals,
    };
  });
}

function sumByType(
  expenses: Array<{ type: string; amount: number }>,
  type: string
) {
  return expenses.filter((e) => e.type === type).reduce((sum, e) => sum + e.amount, 0);
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}
