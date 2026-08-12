import prisma from "../lib/prisma.js";
import { ApiError } from "../utils/apiError.js";

export async function getUserById(id: string) {
  return prisma.user.findUnique({
    where: { id },
    select: { id: true, name: true, email: true, role: true, status: true, createdAt: true },
  });
}

export async function listMembers() {
  const users = await prisma.user.findMany({
    where: { status: "APPROVED" },
    select: { id: true, name: true, email: true, role: true, status: true, createdAt: true },
    orderBy: { name: "asc" },
  });
  return users;
}

export async function listPendingRequests() {
  return prisma.user.findMany({
    where: { status: "PENDING" },
    select: { id: true, name: true, email: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
}

export async function decideJoinRequest(userId: string, decision: "APPROVED" | "REJECTED") {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new ApiError(404, "User not found");
  if (user.status !== "PENDING") {
    throw new ApiError(400, "This request has already been decided");
  }

  return prisma.user.update({
    where: { id: userId },
    data: { status: decision },
    select: { id: true, name: true, email: true, role: true, status: true },
  });
}

/**
 * Hands over the MANAGER role to another approved member. The current
 * manager is demoted to MEMBER so exactly one manager exists at a time.
 */
export async function handoverManagerRole(currentManagerId: string, newManagerId: string) {
  if (currentManagerId === newManagerId) {
    throw new ApiError(400, "You already are the Manager");
  }

  const target = await prisma.user.findUnique({ where: { id: newManagerId } });
  if (!target || target.status !== "APPROVED") {
    throw new ApiError(400, "Target user must be an approved member");
  }

  const [, promoted] = await prisma.$transaction([
    prisma.user.update({ where: { id: currentManagerId }, data: { role: "MEMBER" } }),
    prisma.user.update({ where: { id: newManagerId }, data: { role: "MANAGER" } }),
  ]);

  return promoted;
}
