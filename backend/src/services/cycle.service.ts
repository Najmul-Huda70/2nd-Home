import prisma from "../lib/prisma.js";
import { ApiError } from "../utils/apiError.js";

const MANAGER_SELECT = { id: true, name: true } as const;

export async function listCycles(messId: string) {
  return prisma.messCycle.findMany({
    where: { messId },
    include: { manager: { select: MANAGER_SELECT } },
    orderBy: { cycleNumber: "desc" },
  });
}

export async function getOrCreateActiveCycle(messId: string) {
  const open = await prisma.messCycle.findFirst({
    where: { messId, status: "OPEN" },
    include: { manager: { select: MANAGER_SELECT } },
    orderBy: { cycleNumber: "desc" },
  });
  if (open) return open;

  const [lastCycle, manager] = await Promise.all([
    prisma.messCycle.findFirst({
      where: { messId },
      orderBy: { cycleNumber: "desc" },
    }),
    prisma.user.findFirst({
      where: { messId, role: "MANAGER", status: "APPROVED" },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  if (!manager) {
    throw new ApiError(400, "No active manager found for this mess");
  }

  return prisma.messCycle.create({
    data: {
      messId,
      cycleNumber: (lastCycle?.cycleNumber ?? 0) + 1,
      managerId: manager.id,
      status: "OPEN",
    },
    include: { manager: { select: MANAGER_SELECT } },
  });
}

export async function resolveCycle(messId: string, cycleId?: string) {
  if (!cycleId) return getOrCreateActiveCycle(messId);

  const cycle = await prisma.messCycle.findUnique({
    where: { id: cycleId },
    include: { manager: { select: MANAGER_SELECT } },
  });
  if (!cycle || cycle.messId !== messId) {
    throw new ApiError(404, "Accounting cycle not found");
  }
  return cycle;
}

export async function assertCycleOpen(messId: string, cycleId: string) {
  const cycle = await prisma.messCycle.findUnique({ where: { id: cycleId } });
  if (!cycle || cycle.messId !== messId) {
    throw new ApiError(404, "Accounting cycle not found");
  }
  if (cycle.status !== "OPEN") {
    throw new ApiError(403, `Cycle #${cycle.cycleNumber} is closed and cannot be modified.`);
  }
  return cycle;
}
