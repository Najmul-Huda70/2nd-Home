import prisma from "../lib/prisma.js";
import { ApiError } from "../utils/apiError.js";
import { previousMonthKey } from "./monthLock.service.js";

/**
 * Meal Rate            = Total Bazaar Expense / Total Mess Meals
 * User Meal Cost       = User Meals * Meal Rate
 * Shared Fixed Charges = (Rent + Salary + Utility + Other) / Approved Member Count
 * User Cost            = User Meal Cost + Shared Fixed Charges
 * User Balance         = User Deposit - User Cost
 *
 * Only BAZAAR expenses feed the meal rate — rent/salary/utility bills are
 * split evenly across every approved member as a flat shared charge,
 * matching standard bachelor-mess accounting practice.
 */

interface MonthRange {
  gte: Date;
  lt: Date;
}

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

function monthRange(month: string): MonthRange {
  const [year, mon] = month.split("-").map(Number);
  return {
    gte: new Date(Date.UTC(year, mon - 1, 1)),
    lt: new Date(Date.UTC(year, mon, 1)),
  };
}

export async function getMessSummary(messId: string, month: string) {
  const range = monthRange(month);
  const prevMonth = previousMonthKey(month);

  const [meals, expenses, deposits, members, closure, prevClosure] = await Promise.all([
    prisma.meal.findMany({ where: { messId, date: range } }),
    prisma.expense.findMany({ where: { messId, date: range } }),
    prisma.deposit.findMany({ where: { messId, date: range } }),
    prisma.user.findMany({ where: { messId, status: "APPROVED" } }),
    prisma.monthClosure.findUnique({ where: { messId_month: { messId, month } } }),
    prisma.monthClosure.findUnique({ where: { messId_month: { messId, month: prevMonth } } }),
  ]);

  const openingBalances = (prevClosure?.balancesJson as Record<string, number> | null) ?? {};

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

  return {
    month,
    isClosed: Boolean(closure),
    closedAt: closure?.closedAt ?? null,
    totalMeals: round2(totalMeals),
    bazaarTotal: round2(bazaarTotal),
    fixedChargesTotal: round2(fixedChargesTotal),
    totalExpense: round2(totalExpense),
    mealRate: round2(mealRate),
    memberCount: members.length,
    perMember,
  };
}

export async function closeMonth(messId: string, month: string, closedById: string) {
  const existing = await prisma.monthClosure.findUnique({
    where: { messId_month: { messId, month } },
  });
  if (existing) {
    throw new ApiError(400, `Month ${month} is already closed`);
  }

  const summary = await getMessSummary(messId, month);
  const balancesJson: Record<string, number> = {};
  for (const row of summary.perMember) {
    balancesJson[row.userId] = row.balance;
  }

  return prisma.monthClosure.create({
    data: { messId, month, closedById, balancesJson },
  });
}

export async function reopenMonth(messId: string, month: string) {
  const existing = await prisma.monthClosure.findUnique({
    where: { messId_month: { messId, month } },
  });
  if (!existing) {
    throw new ApiError(404, `Month ${month} is not closed`);
  }
  await prisma.monthClosure.delete({
    where: { messId_month: { messId, month } },
  });
}

export async function getUserBalance(messId: string, userId: string, month: string) {
  const summary = await getMessSummary(messId, month);
  const record = summary.perMember.find((p: { userId: string }) => p.userId === userId);
  return record ?? null;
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
