import prisma from "../lib/prisma.js";
import { ApiError } from "../utils/apiError.js";

export const FREE_MEMBER_LIMIT = 8;
export const PRO_MONTHLY_PRICE_BDT = 199;

export function isMessProActive(mess: { plan: "FREE" | "PRO"; proExpiresAt: Date | null }): boolean {
  if (mess.plan !== "PRO") return false;
  if (!mess.proExpiresAt) return true;
  return mess.proExpiresAt.getTime() > Date.now();
}

export async function getBillingOverview(messId: string) {
  const [mess, approvedMembers, paymentRequests] = await Promise.all([
    prisma.mess.findUnique({
      where: { id: messId },
      select: { id: true, name: true, plan: true, proExpiresAt: true },
    }),
    prisma.user.count({ where: { messId, status: "APPROVED" } }),
    prisma.paymentRequest.findMany({
      where: { messId },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  if (!mess) throw new ApiError(404, "Mess not found");

  const activePro = isMessProActive(mess);
  return {
    plan: activePro ? "PRO" : "FREE",
    proExpiresAt: activePro ? mess.proExpiresAt : null,
    monthlyPriceBdt: PRO_MONTHLY_PRICE_BDT,
    memberLimit: activePro ? null : FREE_MEMBER_LIMIT,
    approvedMembers,
    paymentRequests,
  };
}

interface SubmitUpgradeInput {
  messId: string;
  requestedById: string;
  method: "BKASH" | "NAGAD";
  senderNumber: string;
  transactionId: string;
  months: number;
}

export async function submitUpgradeRequest(input: SubmitUpgradeInput) {
  const cleanTx = input.transactionId.trim().toUpperCase();
  const cleanPhone = input.senderNumber.trim();
  if (!cleanPhone || cleanPhone.length < 10) {
    throw new ApiError(400, "Valid sender mobile number is required");
  }
  if (!cleanTx || cleanTx.length < 4) {
    throw new ApiError(400, "Valid Transaction ID is required");
  }
  const months = Math.min(12, Math.max(1, Math.floor(input.months || 1)));

  const existingTx = await prisma.paymentRequest.findUnique({
    where: { transactionId: cleanTx },
  });
  if (existingTx) {
    throw new ApiError(409, "This Transaction ID has already been submitted");
  }

  return prisma.paymentRequest.create({
    data: {
      messId: input.messId,
      requestedById: input.requestedById,
      method: input.method,
      senderNumber: cleanPhone,
      transactionId: cleanTx,
      months,
      amount: months * PRO_MONTHLY_PRICE_BDT,
    },
  });
}
