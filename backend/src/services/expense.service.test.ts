import { beforeEach, describe, expect, it, vi } from "vitest";

const mockPrisma = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  expense: {
    create: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn((args) => ({ op: "update", args })),
    delete: vi.fn(),
  },
  $transaction: vi.fn(),
}));

const mockCycleService = vi.hoisted(() => ({
  getOrCreateActiveCycle: vi.fn(),
  resolveCycle: vi.fn(),
  assertCycleOpen: vi.fn(),
}));

vi.mock("../lib/prisma.js", () => ({ default: mockPrisma }));
vi.mock("./cycle.service.js", () => mockCycleService);

import {
  batchUpdateExpenses,
  createExpense,
  deleteExpense,
  listExpenses,
} from "./expense.service.js";

describe("expense.service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("createExpense rejects amount <= 0", async () => {
    await expect(
      createExpense({
        messId: "mess-1",
        amount: 0,
        date: "2026-12-01",
        recordedById: "u1",
      })
    ).rejects.toThrow("Amount must be greater than 0");
  });

  it("createExpense rejects non-approved or foreign member", async () => {
    mockCycleService.getOrCreateActiveCycle.mockResolvedValue({ id: "cycle-1" });
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "u1",
      messId: "other-mess",
      status: "APPROVED",
    });

    await expect(
      createExpense({
        messId: "mess-1",
        amount: 450,
        date: "2026-12-01",
        recordedById: "u1",
      })
    ).rejects.toThrow("Selected member must be an approved member of your mess");
  });

  it("createExpense stores expense in active cycle with default BAZAAR type", async () => {
    mockCycleService.getOrCreateActiveCycle.mockResolvedValue({ id: "cycle-1" });
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "u1",
      messId: "mess-1",
      status: "APPROVED",
    });
    mockPrisma.expense.create.mockResolvedValue({ id: "e1", amount: 450, type: "BAZAAR" });

    const created = await createExpense({
      messId: "mess-1",
      amount: 450,
      date: "2026-12-01",
      description: "Vegetables",
      recordedById: "u1",
    });

    expect(mockPrisma.expense.create).toHaveBeenCalledWith({
      data: {
        messId: "mess-1",
        cycleId: "cycle-1",
        type: "BAZAAR",
        amount: 450,
        date: new Date("2026-12-01"),
        description: "Vegetables",
        recordedById: "u1",
      },
    });
    expect(created.id).toBe("e1");
  });

  it("batchUpdateExpenses rejects invalid amounts and missing ids", async () => {
    mockCycleService.getOrCreateActiveCycle.mockResolvedValue({ id: "cycle-1" });

    await expect(
      batchUpdateExpenses("mess-1", [{ id: "e1", amount: -10 }])
    ).rejects.toThrow("Amount must be greater than 0");

    mockPrisma.expense.findMany.mockResolvedValue([]);
    await expect(
      batchUpdateExpenses("mess-1", [{ id: "e1", amount: 300 }])
    ).rejects.toThrow("One or more expenses were not found in the active cycle");
  });

  it("batchUpdateExpenses updates all valid expenses in a transaction", async () => {
    mockCycleService.getOrCreateActiveCycle.mockResolvedValue({ id: "cycle-1" });
    mockPrisma.expense.findMany.mockResolvedValue([{ id: "e1" }]);
    mockPrisma.$transaction.mockResolvedValue([{ id: "e1" }]);

    await batchUpdateExpenses("mess-1", [{ id: "e1", amount: 520, description: "  Chicken  " }]);

    expect(mockPrisma.expense.update).toHaveBeenCalledWith({
      where: { id: "e1" },
      data: expect.objectContaining({
        amount: 520,
        description: "Chicken",
      }),
    });
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it("listExpenses resolves cycle and fetches descending expenses", async () => {
    mockCycleService.resolveCycle.mockResolvedValue({ id: "cycle-2" });
    mockPrisma.expense.findMany.mockResolvedValue([{ id: "e2", amount: 150 }]);

    const rows = await listExpenses("mess-1", "cycle-2");

    expect(mockCycleService.resolveCycle).toHaveBeenCalledWith("mess-1", "cycle-2");
    expect(rows).toEqual([{ id: "e2", amount: 150 }]);
  });

  it("deleteExpense throws 404 when missing and deletes when valid & cycle open", async () => {
    mockPrisma.expense.findUnique.mockResolvedValueOnce(null);
    await expect(deleteExpense("mess-1", "e99")).rejects.toThrow("Expense not found");

    mockPrisma.expense.findUnique.mockResolvedValueOnce({
      id: "e1",
      messId: "mess-1",
      cycleId: "cycle-1",
    });
    mockCycleService.assertCycleOpen.mockResolvedValue(undefined);
    mockPrisma.expense.delete.mockResolvedValue({ id: "e1" });

    await deleteExpense("mess-1", "e1");

    expect(mockCycleService.assertCycleOpen).toHaveBeenCalledWith("mess-1", "cycle-1");
    expect(mockPrisma.expense.delete).toHaveBeenCalledWith({ where: { id: "e1" } });
  });
});
