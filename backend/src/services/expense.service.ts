import prisma from "../lib/prisma.js";
import { ApiError } from "../utils/apiError.js";
import { assertCycleOpen, getOrCreateActiveCycle, resolveCycle } from "./cycle.service.js";

interface CreateExpenseInput {
  messId: string;
  type: "BAZAAR" | "RENT" | "UTILITY" | "SALARY" | "OTHER";
  amount: number;
  date: string;
  description?: string;
  recordedById: string;
}

export async function createExpense(input: CreateExpenseInput) {
  if (input.amount <= 0) throw new ApiError(400, "Amount must be greater than 0");
  const activeCycle = await getOrCreateActiveCycle(input.messId);

  return prisma.expense.create({
    data: {
      messId: input.messId,
      cycleId: activeCycle.id,
      type: input.type,
      amount: input.amount,
      date: new Date(input.date),
      description: input.description,
      recordedById: input.recordedById,
    },
  });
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
