import { beforeEach, describe, expect, it, vi } from "vitest";

const mockPrisma = vi.hoisted(() => ({
  mess: {
    findUnique: vi.fn(),
  },
  user: {
    count: vi.fn(),
  },
  paymentRequest: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
  },
}));

vi.mock("../lib/prisma.js", () => ({
  default: mockPrisma,
}));

import {
  FREE_MEMBER_LIMIT,
  PRO_PACKAGES,
  generateUniquePaymentRef,
  getBillingOverview,
  isMessProActive,
  submitUpgradeRequest,
} from "./billing.service.js";

describe("billing.service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("defines expected Pro package pricing tiers", () => {
    expect(PRO_PACKAGES).toEqual({
      3: 100,
      6: 200,
      12: 300,
      24: 500,
    });
  });

  it("checks isMessProActive accurately for FREE, lifetime PRO, active PRO, and expired PRO", () => {
    expect(isMessProActive({ plan: "FREE", proExpiresAt: null })).toBe(false);
    expect(isMessProActive({ plan: "PRO", proExpiresAt: null })).toBe(true);
    expect(
      isMessProActive({ plan: "PRO", proExpiresAt: new Date(Date.now() + 86_400_000) })
    ).toBe(true);
    expect(
      isMessProActive({ plan: "PRO", proExpiresAt: new Date(Date.now() - 86_400_000) })
    ).toBe(false);
  });

  it("generateUniquePaymentRef returns a 6-character alphanumeric ref and retries on collision", async () => {
    mockPrisma.mess.findUnique
      .mockResolvedValueOnce({ id: "existing-mess" })
      .mockResolvedValueOnce(null);

    const ref = await generateUniquePaymentRef();

    expect(ref).toMatch(/^[A-Za-z0-9]{6}$/);
    expect(mockPrisma.mess.findUnique).toHaveBeenCalledTimes(2);
  });

  it("getBillingOverview returns FREE plan limits and paymentRef", async () => {
    mockPrisma.mess.findUnique.mockResolvedValue({
      id: "mess-1",
      name: "Dream Mess",
      paymentRef: "2HA7B3",
      plan: "FREE",
      proExpiresAt: null,
    });
    mockPrisma.user.count.mockResolvedValue(5);
    mockPrisma.paymentRequest.findMany.mockResolvedValue([]);

    const overview = await getBillingOverview("mess-1");

    expect(overview).toEqual({
      plan: "FREE",
      proExpiresAt: null,
      paymentRef: "2HA7B3",
      monthlyPriceBdt: 100,
      memberLimit: FREE_MEMBER_LIMIT,
      approvedMembers: 5,
      paymentRequests: [],
    });
  });

  it("getBillingOverview throws 404 when mess does not exist", async () => {
    mockPrisma.mess.findUnique.mockResolvedValue(null);
    mockPrisma.user.count.mockResolvedValue(0);
    mockPrisma.paymentRequest.findMany.mockResolvedValue([]);

    await expect(getBillingOverview("missing")).rejects.toThrow("Mess not found");
  });

  it("submitUpgradeRequest rejects invalid package duration", async () => {
    await expect(
      submitUpgradeRequest({
        messId: "mess-1",
        requestedById: "u1",
        method: "BKASH",
        months: 1,
      })
    ).rejects.toThrow("Package duration must be 3, 6, 12, or 24 months");
  });

  it("submitUpgradeRequest rejects duplicate pending request", async () => {
    mockPrisma.mess.findUnique.mockResolvedValue({ paymentRef: "2HA7B3" });
    mockPrisma.paymentRequest.findFirst.mockResolvedValue({ id: "req-1", status: "PENDING" });

    await expect(
      submitUpgradeRequest({
        messId: "mess-1",
        requestedById: "u1",
        method: "NAGAD",
        months: 6,
      })
    ).rejects.toThrow("You already have a pending payment request awaiting verification");
  });

  it("submitUpgradeRequest creates request using mess paymentRef and package price", async () => {
    mockPrisma.mess.findUnique.mockResolvedValue({ paymentRef: "2HA7B3" });
    mockPrisma.paymentRequest.findFirst.mockResolvedValue(null);
    mockPrisma.paymentRequest.create.mockResolvedValue({
      id: "req-2",
      referenceCode: "2HA7B3",
      months: 12,
      amount: 300,
    });

    const created = await submitUpgradeRequest({
      messId: "mess-1",
      requestedById: "u1",
      method: "BKASH",
      months: 12,
    });

    expect(mockPrisma.paymentRequest.create).toHaveBeenCalledWith({
      data: {
        messId: "mess-1",
        requestedById: "u1",
        method: "BKASH",
        referenceCode: "2HA7B3",
        months: 12,
        amount: 300,
      },
    });
    expect(created.amount).toBe(300);
  });
});
