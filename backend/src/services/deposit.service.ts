import prisma from "../lib/prisma.js";
import { ApiError } from "../utils/apiError.js";

interface CreateDepositInput {
  userId: string;
  amount: number;
  date: string;
  note?: string;
  recordedBy: string;
}

export async function createDeposit(input: CreateDepositInput) {
  if (input.amount <= 0) throw new ApiError(400, "Deposit amount must be greater than 0");

  const target = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!target || target.status !== "APPROVED") {
    throw new ApiError(400, "Deposits can only be recorded for approved members");
  }

  return prisma.deposit.create({
    data: {
      userId: input.userId,
      amount: input.amount,
      date: new Date(input.date),
      note: input.note,
      recordedBy: input.recordedBy,
    },
  });
}

export async function listDepositsForUser(userId: string) {
  return prisma.deposit.findMany({ where: { userId }, orderBy: { date: "desc" } });
}

export async function listAllDeposits() {
  return prisma.deposit.findMany({
    include: { user: { select: { id: true, name: true } } },
    orderBy: { date: "desc" },
  });
}
