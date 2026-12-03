import prisma from "../lib/prisma.js";
import { ApiError } from "../utils/apiError.js";
import { FREE_MEMBER_LIMIT, isMessProActive } from "./billing.service.js";
import {
  closeCurrentCycleAndStartNext,
  getMessSummary,
} from "./calculation.service.js";
import { getOrCreateActiveCycle } from "./cycle.service.js";

export async function getUserById(id: string) {
  return prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      messId: true,
      name: true,
      email: true,
      role: true,
      status: true,
      isSuperAdmin: true,
      createdAt: true,
      mess: { select: { id: true, name: true, inviteCode: true } },
    },
  });
}

export async function listMembers(messId: string) {
  return prisma.user.findMany({
    where: { messId, status: "APPROVED" },
    select: { id: true, name: true, email: true, role: true, status: true, createdAt: true },
    orderBy: { name: "asc" },
  });
}

export async function listPendingRequests(messId: string) {
  return prisma.user.findMany({
    where: { messId, status: "PENDING" },
    select: { id: true, name: true, email: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
}

export async function decideJoinRequest(
  messId: string,
  userId: string,
  decision: "APPROVED" | "REJECTED"
) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.messId !== messId) throw new ApiError(404, "User not found");
  if (user.status !== "PENDING") {
    throw new ApiError(400, "This request has already been decided");
  }

  if (decision === "APPROVED") {
    const [mess, approvedCount] = await Promise.all([
      prisma.mess.findUnique({
        where: { id: messId },
        select: { plan: true, proExpiresAt: true },
      }),
      prisma.user.count({ where: { messId, status: "APPROVED" } }),
    ]);

    if (mess && !isMessProActive(mess) && approvedCount >= FREE_MEMBER_LIMIT) {
      throw new ApiError(
        403,
        `Free plan supports up to ${FREE_MEMBER_LIMIT} approved members. Upgrade to Pro in Billing to approve more.`
      );
    }
  }

  return prisma.user.update({
    where: { id: userId },
    data: { status: decision },
    select: { id: true, name: true, email: true, role: true, status: true },
  });
}

/**
 * Hands over the MANAGER role to another approved member in the same mess.
 * - closeCycle = true (default): closes the current OPEN cycle with closing
 *   balance snapshot and starts a new OPEN cycle under the new Manager.
 * - closeCycle = false: transfers the Manager role and reassigns the current
 *   OPEN cycle to the new Manager without closing the cycle (e.g. emergency leave).
 */
export async function handoverManagerRole(
  messId: string,
  currentManagerId: string,
  newManagerId: string,
  closeCycle = true
) {
  if (currentManagerId === newManagerId) {
    throw new ApiError(400, "You already are the Manager");
  }

  const target = await prisma.user.findUnique({ where: { id: newManagerId } });
  if (!target || target.messId !== messId || target.status !== "APPROVED") {
    throw new ApiError(400, "Target user must be an approved member of your mess");
  }

  if (closeCycle) {
    await closeCurrentCycleAndStartNext(messId, newManagerId);
    const [, promoted] = await prisma.$transaction([
      prisma.user.update({ where: { id: currentManagerId }, data: { role: "MEMBER" } }),
      prisma.user.update({ where: { id: newManagerId }, data: { role: "MANAGER" } }),
    ]);
    return promoted;
  }

  const activeCycle = await getOrCreateActiveCycle(messId);
  const [, promoted] = await prisma.$transaction([
    prisma.user.update({ where: { id: currentManagerId }, data: { role: "MEMBER" } }),
    prisma.user.update({ where: { id: newManagerId }, data: { role: "MANAGER" } }),
    prisma.messCycle.update({
      where: { id: activeCycle.id },
      data: { managerId: newManagerId },
    }),
  ]);

  return promoted;
}

/**
 * Removes an approved member only when they have zero activity (no meals,
 * deposits, or bazaar expenses) in the current active cycle.
 * Any carried-forward opening balance from the previous cycle is returned
 * so the manager confirms settlement before removal.
 */
export async function removeMember(
  messId: string,
  currentManagerId: string,
  targetUserId: string
) {
  if (currentManagerId === targetUserId) {
    throw new ApiError(400, "You cannot remove yourself. Transfer Manager role first.");
  }

  const target = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!target || target.messId !== messId || target.status !== "APPROVED") {
    throw new ApiError(404, "Approved member not found");
  }

  const activeCycle = await getOrCreateActiveCycle(messId);
  const [summary, activeExpenseCount] = await Promise.all([
    getMessSummary(messId, activeCycle.id),
    prisma.expense.count({
      where: { messId, cycleId: activeCycle.id, recordedById: targetUserId },
    }),
  ]);

  const memberRow = summary.perMember.find((m) => m.userId === targetUserId);
  if (
    activeExpenseCount > 0 ||
    (memberRow && (memberRow.meals > 0 || memberRow.deposit !== 0))
  ) {
    throw new ApiError(
      400,
      "Cannot remove a member mid-cycle while they have meals, deposits, or expenses in the active cycle. Close the current cycle first."
    );
  }

  await prisma.user.update({
    where: { id: targetUserId },
    data: { status: "REMOVED" },
  });

  return {
    id: target.id,
    name: target.name,
    settledOpeningBalance: memberRow?.openingBalance ?? 0,
  };
}
