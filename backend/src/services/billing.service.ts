import crypto from "node:crypto";
import type { BillingOverview, MessPlan, PaymentMethod } from "@2nd-home/shared";
import prisma from "../lib/prisma.js";
import { ApiError } from "../utils/apiError.js";

export const FREE_MEMBER_LIMIT = 8;
export const PRO_MONTHLY_PRICE_BDT = 100;
export const PRO_PACKAGES: Record<number, number> = {
  3: 100,
  6: 200,
  12: 300,
  24: 500,
};

const REF_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

export async function generateUniquePaymentRef(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    let ref = "";
    for (let i = 0; i < 6; i++) {
      ref += REF_ALPHABET[crypto.randomInt(REF_ALPHABET.length)];
    }
    const exists = await prisma.mess.findUnique({ where: { paymentRef: ref } });
    if (!exists) return ref;
  }
  return `2H${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
}

export function isMessProActive(mess: { plan: MessPlan; proExpiresAt: Date | null }): boolean {
  if (mess.plan !== "PRO") return false;
  if (!mess.proExpiresAt) return true;
  return mess.proExpiresAt.getTime() > Date.now();
}

export async function getBillingOverview(messId: string): Promise<BillingOverview> {
  const [mess, approvedMembers, paymentRequests] = await Promise.all([
    prisma.mess.findUnique({
      where: { id: messId },
      select: { id: true, name: true, paymentRef: true, plan: true, proExpiresAt: true },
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
    paymentRef: mess.paymentRef,
    monthlyPriceBdt: PRO_MONTHLY_PRICE_BDT,
    memberLimit: activePro ? null : FREE_MEMBER_LIMIT,
    approvedMembers,
    paymentRequests,
  };
}

interface SubmitUpgradeInput {
  messId: string;
  requestedById: string;
  method: PaymentMethod;
  months: number;
}

export async function submitUpgradeRequest(input: SubmitUpgradeInput) {
  const months = Number(input.months);
  const amount = PRO_PACKAGES[months];
  if (!amount) {
    throw new ApiError(400, "Package duration must be 3, 6, 12, or 24 months");
  }

  const [mess, existingPending] = await Promise.all([
    prisma.mess.findUnique({
      where: { id: input.messId },
      select: { paymentRef: true },
    }),
    prisma.paymentRequest.findFirst({
      where: { messId: input.messId, status: "PENDING" },
    }),
  ]);

  if (!mess) throw new ApiError(404, "Mess not found");
  if (existingPending) {
    throw new ApiError(409, "You already have a pending payment request awaiting verification");
  }

  return prisma.paymentRequest.create({
    data: {
      messId: input.messId,
      requestedById: input.requestedById,
      method: input.method,
      referenceCode: mess.paymentRef,
      months,
      amount,
    },
  });
}
