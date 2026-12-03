import { beforeEach, describe, expect, it, vi } from "vitest";

const mockPrisma = vi.hoisted(() => ({
  meal: { findMany: vi.fn() },
  expense: { findMany: vi.fn() },
  deposit: { findMany: vi.fn() },
  user: { findMany: vi.fn() },
  messCycle: {
    findUnique: vi.fn(),
    update: vi.fn((args) => ({ op: "update", args })),
    create: vi.fn((args) => ({ op: "create", args })),
  },
  $transaction: vi.fn(),
}));

const mockCycleService = vi.hoisted(() => ({
  resolveCycle: vi.fn(),
  getOrCreateActiveCycle: vi.fn(),
}));

vi.mock("../lib/prisma.js", () => ({
  default: mockPrisma,
}));

vi.mock("./cycle.service.js", () => mockCycleService);

import {
  closeCurrentCycleAndStartNext,
  getMessSummary,
  getUserBalance,
} from "./calculation.service.js";
import { ApiError } from "../utils/apiError.js";

const MESS_ID = "mess-1";

function makeCycle(overrides: Record<string, unknown> = {}) {
  return {
    id: "cycle-1",
    messId: MESS_ID,
    cycleNumber: 1,
    label: "Cycle 1",
    managerId: "u1",
    manager: { id: "u1", name: "Tanvir" },
    status: "OPEN",
    startDate: new Date("2026-11-01T00:00:00Z"),
    endDate: null,
    balancesJson: null,
    ...overrides,
  };
}

describe("calculation.service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("computes meal rate, shared fixed charges, member balances, and cash in hand for Cycle #1", async () => {
    mockCycleService.resolveCycle.mockResolvedValue(makeCycle());
    mockPrisma.user.findMany.mockResolvedValue([
      { id: "u1", name: "Tanvir" },
      { id: "u2", name: "Arif" },
    ]);
    mockPrisma.meal.findMany.mockResolvedValue([
      { userId: "u1", breakfast: 1, lunch: 1, dinner: 1 }, // 3 meals
      { userId: "u2", breakfast: 0.5, lunch: 1, dinner: 0.5 }, // 2 meals -> total 5
    ]);
    mockPrisma.expense.findMany.mockResolvedValue([
      { type: "BAZAAR", amount: 500 }, // mealRate = 500 / 5 = 100
      { type: "RENT", amount: 1000 },
      { type: "UTILITY", amount: 200 }, // fixed = 1200 -> 600 per member
    ]);
    mockPrisma.deposit.findMany.mockResolvedValue([
      { userId: "u1", amount: 1000 },
      { userId: "u2", amount: 800 },
    ]);

    const summary = await getMessSummary(MESS_ID);

    expect(summary.totalMeals).toBe(5);
    expect(summary.bazaarTotal).toBe(500);
    expect(summary.fixedChargesTotal).toBe(1200);
    expect(summary.totalExpense).toBe(1700);
    expect(summary.totalDeposit).toBe(1800);
    expect(summary.mealRate).toBe(100);
    expect(summary.cashInHand).toBe(100); // 0 opening + 1800 deposit - 1700 expense
    expect(summary.isClosed).toBe(false);

    expect(summary.perMember).toEqual([
      {
        userId: "u1",
        name: "Tanvir",
        openingBalance: 0,
        meals: 3,
        mealCost: 300,
        sharedFixedCharge: 600,
        totalCost: 900,
        deposit: 1000,
        balance: 100,
      },
      {
        userId: "u2",
        name: "Arif",
        openingBalance: 0,
        meals: 2,
        mealCost: 200,
        sharedFixedCharge: 600,
        totalCost: 800,
        deposit: 800,
        balance: 0,
      },
    ]);
    expect(mockPrisma.messCycle.findUnique).not.toHaveBeenCalled();
  });

  it("carries forward opening balances from previous cycle and includes them in cashInHand", async () => {
    mockCycleService.resolveCycle.mockResolvedValue(
      makeCycle({ id: "cycle-2", cycleNumber: 2, status: "CLOSED", endDate: new Date() })
    );
    mockPrisma.messCycle.findUnique.mockResolvedValue({
      balancesJson: { u1: 150.5, u2: -50.5 },
    });
    mockPrisma.user.findMany.mockResolvedValue([
      { id: "u1", name: "Tanvir" },
      { id: "u2", name: "Arif" },
    ]);
    mockPrisma.meal.findMany.mockResolvedValue([
      { userId: "u1", breakfast: 0, lunch: 2, dinner: 0 },
      { userId: "u2", breakfast: 0, lunch: 2, dinner: 0 },
    ]);
    mockPrisma.expense.findMany.mockResolvedValue([{ type: "BAZAAR", amount: 400 }]);
    mockPrisma.deposit.findMany.mockResolvedValue([{ userId: "u2", amount: 300 }]);

    const summary = await getMessSummary(MESS_ID, "cycle-2");

    expect(summary.isClosed).toBe(true);
    expect(summary.mealRate).toBe(100);
    // totalOpeningBalance = 150.5 + (-50.5) = 100; cashInHand = 100 + 300 - 400 = 0
    expect(summary.cashInHand).toBe(0);
    expect(summary.perMember[0]).toMatchObject({
      userId: "u1",
      openingBalance: 150.5,
      totalCost: 200,
      deposit: 0,
      balance: -49.5,
    });
    expect(summary.perMember[1]).toMatchObject({
      userId: "u2",
      openingBalance: -50.5,
      totalCost: 200,
      deposit: 300,
      balance: 49.5,
    });
  });

  it("returns mealRate 0 when totalMeals is 0", async () => {
    mockCycleService.resolveCycle.mockResolvedValue(makeCycle());
    mockPrisma.user.findMany.mockResolvedValue([{ id: "u1", name: "Tanvir" }]);
    mockPrisma.meal.findMany.mockResolvedValue([]);
    mockPrisma.expense.findMany.mockResolvedValue([{ type: "BAZAAR", amount: 250 }]);
    mockPrisma.deposit.findMany.mockResolvedValue([]);

    const summary = await getMessSummary(MESS_ID);

    expect(summary.totalMeals).toBe(0);
    expect(summary.mealRate).toBe(0);
    expect(summary.perMember[0].mealCost).toBe(0);
    expect(summary.perMember[0].balance).toBe(0);
  });

  it("getUserBalance returns the member row or null if missing", async () => {
    mockCycleService.resolveCycle.mockResolvedValue(makeCycle());
    mockPrisma.user.findMany.mockResolvedValue([{ id: "u1", name: "Tanvir" }]);
    mockPrisma.meal.findMany.mockResolvedValue([]);
    mockPrisma.expense.findMany.mockResolvedValue([]);
    mockPrisma.deposit.findMany.mockResolvedValue([{ userId: "u1", amount: 500 }]);

    const found = await getUserBalance(MESS_ID, "u1");
    const missing = await getUserBalance(MESS_ID, "unknown");

    expect(found?.deposit).toBe(500);
    expect(missing).toBeNull();
  });

  it("closeCurrentCycleAndStartNext snapshots balances and creates next cycle", async () => {
    const active = makeCycle({ id: "cycle-1", cycleNumber: 1, status: "OPEN", managerId: "u1" });
    mockCycleService.getOrCreateActiveCycle.mockResolvedValue(active);
    mockCycleService.resolveCycle.mockResolvedValue(active);
    mockPrisma.user.findMany.mockResolvedValue([{ id: "u1", name: "Tanvir" }]);
    mockPrisma.meal.findMany.mockResolvedValue([
      { userId: "u1", breakfast: 1, lunch: 1, dinner: 0 },
    ]);
    mockPrisma.expense.findMany.mockResolvedValue([{ type: "BAZAAR", amount: 200 }]);
    mockPrisma.deposit.findMany.mockResolvedValue([{ userId: "u1", amount: 350 }]);
    mockPrisma.$transaction.mockResolvedValue([
      { id: "cycle-1", status: "CLOSED" },
      { id: "cycle-2", cycleNumber: 2, status: "OPEN" },
    ]);

    const res = await closeCurrentCycleAndStartNext(MESS_ID, "u2", "  Winter Cycle  ");

    expect(mockPrisma.messCycle.update).toHaveBeenCalledWith({
      where: { id: "cycle-1" },
      data: expect.objectContaining({
        status: "CLOSED",
        balancesJson: { u1: 150 },
      }),
    });
    expect(mockPrisma.messCycle.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          messId: MESS_ID,
          cycleNumber: 2,
          managerId: "u2",
          label: "Winter Cycle",
          status: "OPEN",
        }),
      })
    );
    expect(res.closedCycle.status).toBe("CLOSED");
    expect(res.nextCycle.cycleNumber).toBe(2);
  });

  it("closeCurrentCycleAndStartNext rejects when cycle is already closed", async () => {
    mockCycleService.getOrCreateActiveCycle.mockResolvedValue(
      makeCycle({ status: "CLOSED" })
    );

    await expect(closeCurrentCycleAndStartNext(MESS_ID)).rejects.toThrow(ApiError);
  });
});
