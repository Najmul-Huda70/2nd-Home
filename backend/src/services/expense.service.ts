import prisma from "../lib/prisma.js";
import { ApiError } from "../utils/apiError.js";
import { assertMonthOpen } from "./monthLock.service.js";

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
  await assertMonthOpen(input.messId, input.date);

  return prisma.expense.create({
    data: {
      messId: input.messId,
      type: input.type,
      amount: input.amount,
      date: new Date(input.date),
      description: input.description,
      recordedById: input.recordedById,
    },
  });
}

export async function listExpenses(messId: string, month?: string) {
  const where: { messId: string; date?: { gte: Date; lt: Date } } = { messId };
  if (month) {
    const [year, mon] = month.split("-").map(Number);
    where.date = {
      gte: new Date(Date.UTC(year, mon - 1, 1)),
      lt: new Date(Date.UTC(year, mon, 1)),
    };
  }

  return prisma.expense.findMany({
    where,
    include: { recordedBy: { select: { id: true, name: true } } },
    orderBy: { date: "desc" },
  });
}

export async function deleteExpense(messId: string, id: string) {
  const existing = await prisma.expense.findUnique({ where: { id } });
  if (!existing || existing.messId !== messId) {
    throw new ApiError(404, "Expense not found");
  }
  await assertMonthOpen(messId, existing.date.toISOString().slice(0, 7));
  await prisma.expense.delete({ where: { id } });
}
