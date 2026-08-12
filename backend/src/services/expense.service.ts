import prisma from "../lib/prisma.js";
import { ApiError } from "../utils/apiError.js";

interface CreateExpenseInput {
  type: "BAZAAR" | "RENT" | "UTILITY" | "SALARY" | "OTHER";
  amount: number;
  date: string;
  description?: string;
  recordedById: string;
}

export async function createExpense(input: CreateExpenseInput) {
  if (input.amount <= 0) throw new ApiError(400, "Amount must be greater than 0");

  return prisma.expense.create({
    data: {
      type: input.type,
      amount: input.amount,
      date: new Date(input.date),
      description: input.description,
      recordedById: input.recordedById,
    },
  });
}

export async function listExpenses(month?: string) {
  const where: { date?: { gte: Date; lt: Date } } = {};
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

export async function deleteExpense(id: string) {
  const existing = await prisma.expense.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, "Expense not found");
  await prisma.expense.delete({ where: { id } });
}
