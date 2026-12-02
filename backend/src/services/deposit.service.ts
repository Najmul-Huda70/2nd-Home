import prisma from "../lib/prisma.js";
import { ApiError } from "../utils/apiError.js";
import { assertMonthOpen } from "./monthLock.service.js";

interface CreateDepositInput {
  messId: string;
  userId: string;
  amount: number;
  date: string;
  note?: string;
  recordedBy: string;
}

export async function createDeposit(input: CreateDepositInput) {
  if (input.amount <= 0) throw new ApiError(400, "Deposit amount must be greater than 0");
  await assertMonthOpen(input.messId, input.date);

  const target = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!target || target.messId !== input.messId || target.status !== "APPROVED") {
    throw new ApiError(400, "Deposits can only be recorded for approved members of your mess");
  }

  return prisma.deposit.create({
    data: {
      messId: input.messId,
      userId: input.userId,
      amount: input.amount,
      date: new Date(input.date),
      note: input.note,
      recordedBy: input.recordedBy,
    },
  });
}

export async function listDepositsForUser(messId: string, userId: string) {
  return prisma.deposit.findMany({
    where: { messId, userId },
    orderBy: { date: "desc" },
  });
}

export async function listAllDeposits(messId: string) {
  return prisma.deposit.findMany({
    where: { messId },
    include: { user: { select: { id: true, name: true } } },
    orderBy: { date: "desc" },
  });
}
