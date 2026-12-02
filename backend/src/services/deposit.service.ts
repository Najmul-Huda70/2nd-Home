import prisma from "../lib/prisma.js";
import { ApiError } from "../utils/apiError.js";
import { getOrCreateActiveCycle, resolveCycle } from "./cycle.service.js";

interface CreateDepositInput {
  messId: string;
  userId: string;
  columnName?: string;
  amount: number;
  date: string;
  note?: string;
  recordedBy: string;
}

export async function createDeposit(input: CreateDepositInput) {
  if (input.amount <= 0) throw new ApiError(400, "Deposit amount must be greater than 0");
  const activeCycle = await getOrCreateActiveCycle(input.messId);

  const target = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!target || target.messId !== input.messId || target.status !== "APPROVED") {
    throw new ApiError(400, "Deposits can only be recorded for approved members of your mess");
  }

  const columnName = input.columnName?.trim() || "Cash 1";
  const targetDate = new Date(input.date);

  const existing = await prisma.deposit.findFirst({
    where: {
      messId: input.messId,
      cycleId: activeCycle.id,
      userId: input.userId,
      columnName,
    },
  });

  if (existing) {
    return prisma.deposit.update({
      where: { id: existing.id },
      data: {
        amount: input.amount,
        date: targetDate,
        note: input.note,
        recordedBy: input.recordedBy,
      },
    });
  }

  return prisma.deposit.create({
    data: {
      messId: input.messId,
      cycleId: activeCycle.id,
      userId: input.userId,
      columnName,
      amount: input.amount,
      date: targetDate,
      note: input.note,
      recordedBy: input.recordedBy,
    },
  });
}

export async function saveDepositMatrix(
  messId: string,
  renames: Array<{ from: string; to: string }>,
  updates: Array<{ userId: string; columnName: string; amount: number }>,
  recordedBy: string
) {
  const activeCycle = await getOrCreateActiveCycle(messId);
  const todayIso = new Date().toISOString().slice(0, 10);
  const todayDate = new Date(todayIso);

  for (const r of renames) {
    if (!r.to.trim()) throw new ApiError(400, "Column name cannot be empty");
  }
  for (const u of updates) {
    if (u.amount < 0 || Number.isNaN(u.amount)) {
      throw new ApiError(400, "Deposit amount cannot be negative");
    }
  }

  await prisma.$transaction(async (tx) => {
    for (const r of renames) {
      const fromName = r.from.trim();
      const toName = r.to.trim();
      if (fromName === toName) continue;
      await tx.deposit.updateMany({
        where: { messId, cycleId: activeCycle.id, columnName: fromName },
        data: { columnName: toName },
      });
    }

    for (const u of updates) {
      const col = u.columnName.trim();
      const existing = await tx.deposit.findFirst({
        where: { messId, cycleId: activeCycle.id, userId: u.userId, columnName: col },
      });

      if (existing) {
        await tx.deposit.update({
          where: { id: existing.id },
          data: { amount: u.amount, date: todayDate, recordedBy },
        });
      } else if (u.amount >= 0) {
        await tx.deposit.create({
          data: {
            messId,
            cycleId: activeCycle.id,
            userId: u.userId,
            columnName: col,
            amount: u.amount,
            date: todayDate,
            recordedBy,
          },
        });
      }
    }
  });
}

export async function ensureDepositColumn(
  messId: string,
  columnName: string,
  recordedBy: string
) {
  const cleanName = columnName.trim();
  if (!cleanName) throw new ApiError(400, "Column name is required");

  const activeCycle = await getOrCreateActiveCycle(messId);
  const members = await prisma.user.findMany({
    where: { messId, status: "APPROVED" },
    select: { id: true },
  });

  if (members.length === 0) return [];

  const existing = await prisma.deposit.findMany({
    where: { messId, cycleId: activeCycle.id, columnName: cleanName },
    select: { userId: true },
  });
  const existingUsers = new Set(existing.map((e) => e.userId));
  const missingMembers = members.filter((m) => !existingUsers.has(m.id));

  if (missingMembers.length > 0) {
    const todayDate = new Date(new Date().toISOString().slice(0, 10));
    await prisma.deposit.createMany({
      data: missingMembers.map((m) => ({
        messId,
        cycleId: activeCycle.id,
        userId: m.id,
        columnName: cleanName,
        amount: 0,
        date: todayDate,
        recordedBy,
      })),
    });
  }

  return prisma.deposit.findMany({
    where: { messId, cycleId: activeCycle.id, columnName: cleanName },
  });
}

export async function deleteDepositColumn(messId: string, columnName: string) {
  const activeCycle = await getOrCreateActiveCycle(messId);
  const result = await prisma.deposit.deleteMany({
    where: { messId, cycleId: activeCycle.id, columnName },
  });
  return { deletedCount: result.count };
}

export async function getDepositMatrix(messId: string, cycleId?: string) {
  const cycle = await resolveCycle(messId, cycleId);
  const [members, deposits, prevCycle] = await Promise.all([
    prisma.user.findMany({
      where: { messId, status: "APPROVED" },
      select: { id: true, name: true, role: true },
      orderBy: { name: "asc" },
    }),
    prisma.deposit.findMany({
      where: { messId, cycleId: cycle.id },
      orderBy: [{ createdAt: "asc" }],
    }),
    cycle.cycleNumber > 1
      ? prisma.messCycle.findUnique({
          where: {
            messId_cycleNumber: { messId, cycleNumber: cycle.cycleNumber - 1 },
          },
          select: { balancesJson: true },
        })
      : Promise.resolve(null),
  ]);

  const openingBalances = (prevCycle?.balancesJson as Record<string, number> | null) ?? {};
  return { cycle, members, deposits, openingBalances };
}

export async function listDepositsForUser(messId: string, userId: string, cycleId?: string) {
  const cycle = await resolveCycle(messId, cycleId);
  return prisma.deposit.findMany({
    where: { messId, cycleId: cycle.id, userId },
    orderBy: { date: "desc" },
  });
}

export async function listAllDeposits(messId: string, cycleId?: string) {
  const cycle = await resolveCycle(messId, cycleId);
  return prisma.deposit.findMany({
    where: { messId, cycleId: cycle.id },
    include: { user: { select: { id: true, name: true } } },
    orderBy: { date: "desc" },
  });
}
