import prisma from "../lib/prisma.js";
import { ApiError } from "../utils/apiError.js";
import { assertCycleOpen, getOrCreateActiveCycle, resolveCycle } from "./cycle.service.js";

interface CreateExpenseInput {
  messId: string;
  type?: "BAZAAR" | "RENT" | "UTILITY" | "SALARY" | "OTHER";
  amount: number;
  date: string;
  description?: string;
  recordedById: string;
}

export async function createExpense(input: CreateExpenseInput) {
  if (input.amount <= 0) throw new ApiError(400, "Amount must be greater than 0");
  const activeCycle = await getOrCreateActiveCycle(input.messId);

  const buyer = await prisma.user.findUnique({ where: { id: input.recordedById } });
  if (!buyer || buyer.messId !== input.messId || buyer.status !== "APPROVED") {
    throw new ApiError(400, "Selected member must be an approved member of your mess");
  }

  return prisma.expense.create({
    data: {
      messId: input.messId,
      cycleId: activeCycle.id,
      type: input.type ?? "BAZAAR",
      amount: input.amount,
      date: new Date(input.date),
      description: input.description,
      recordedById: input.recordedById,
    },
  });
}

export async function batchUpdateExpenses(
  messId: string,
  updates: Array<{ id: string; amount: number; description?: string }>
) {
  const activeCycle = await getOrCreateActiveCycle(messId);
  const todayDate = new Date(new Date().toISOString().slice(0, 10));

  for (const u of updates) {
    if (u.amount <= 0 || Number.isNaN(u.amount)) {
      throw new ApiError(400, "Amount must be greater than 0");
    }
  }

  const existing = await prisma.expense.findMany({
    where: {
      id: { in: updates.map((u) => u.id) },
      messId,
      cycleId: activeCycle.id,
    },
    select: { id: true },
  });

  if (existing.length !== updates.length) {
    throw new ApiError(404, "One or more expenses were not found in the active cycle");
  }

  await prisma.$transaction(
    updates.map((u) =>
      prisma.expense.update({
        where: { id: u.id },
        data: {
          amount: u.amount,
          description: u.description?.trim() || null,
          date: todayDate,
        },
      })
    )
  );
}

export async function listExpenses(messId: string, cycleId?: string) {
  const cycle = await resolveCycle(messId, cycleId);
  return prisma.expense.findMany({
    where: { messId, cycleId: cycle.id },
    include: { recordedBy: { select: { id: true, name: true } } },
    orderBy: { date: "desc" },
  });
}

export async function deleteExpense(messId: string, id: string) {
  const existing = await prisma.expense.findUnique({ where: { id } });
  if (!existing || existing.messId !== messId) {
    throw new ApiError(404, "Expense not found");
  }
  await assertCycleOpen(messId, existing.cycleId);
  await prisma.expense.delete({ where: { id } });
}
