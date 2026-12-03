import { beforeEach, describe, expect, it, vi } from "vitest";

const mockTx = vi.hoisted(() => ({
  deposit: {
    updateMany: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
  },
}));

const mockPrisma = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  deposit: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<void>) => cb(mockTx)),
}));

const mockCycleService = vi.hoisted(() => ({
  getOrCreateActiveCycle: vi.fn(),
  resolveCycle: vi.fn(),
}));

vi.mock("../lib/prisma.js", () => ({ default: mockPrisma }));
vi.mock("./cycle.service.js", () => mockCycleService);

import { createDeposit, saveDepositMatrix } from "./deposit.service.js";

describe("deposit.service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("createDeposit rejects amount <= 0", async () => {
    await expect(
      createDeposit({
        messId: "mess-1",
        userId: "u1",
        amount: 0,
        date: "2026-12-01",
        recordedBy: "mgr-1",
      })
    ).rejects.toThrow("Deposit amount must be greater than 0");
  });

  it("createDeposit rejects unapproved member", async () => {
    mockCycleService.getOrCreateActiveCycle.mockResolvedValue({ id: "cycle-1" });
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "u1",
      messId: "mess-1",
      status: "PENDING",
    });

    await expect(
      createDeposit({
        messId: "mess-1",
        userId: "u1",
        amount: 1000,
        date: "2026-12-01",
        recordedBy: "mgr-1",
      })
    ).rejects.toThrow("Deposits can only be recorded for approved members of your mess");
  });

  it("createDeposit creates a new deposit when column cell does not exist", async () => {
    mockCycleService.getOrCreateActiveCycle.mockResolvedValue({ id: "cycle-1" });
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "u1",
      messId: "mess-1",
      status: "APPROVED",
    });
    mockPrisma.deposit.findFirst.mockResolvedValue(null);
    mockPrisma.deposit.create.mockResolvedValue({ id: "d1", amount: 1000, columnName: "Cash 1" });

    const created = await createDeposit({
      messId: "mess-1",
      userId: "u1",
      amount: 1000,
      date: "2026-12-01",
      recordedBy: "mgr-1",
    });

    expect(mockPrisma.deposit.create).toHaveBeenCalledWith({
      data: {
        messId: "mess-1",
        cycleId: "cycle-1",
        userId: "u1",
        columnName: "Cash 1",
        amount: 1000,
        date: new Date("2026-12-01"),
        note: undefined,
        recordedBy: "mgr-1",
      },
    });
    expect(created.id).toBe("d1");
  });

  it("createDeposit updates existing cell when user already has a deposit in that column", async () => {
    mockCycleService.getOrCreateActiveCycle.mockResolvedValue({ id: "cycle-1" });
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "u1",
      messId: "mess-1",
      status: "APPROVED",
    });
    mockPrisma.deposit.findFirst.mockResolvedValue({ id: "d1" });
    mockPrisma.deposit.update.mockResolvedValue({ id: "d1", amount: 1500 });

    const updated = await createDeposit({
      messId: "mess-1",
      userId: "u1",
      columnName: "Cash 2",
      amount: 1500,
      date: "2026-12-02",
      recordedBy: "mgr-1",
    });

    expect(mockPrisma.deposit.update).toHaveBeenCalledWith({
      where: { id: "d1" },
      data: {
        amount: 1500,
        date: new Date("2026-12-02"),
        note: undefined,
        recordedBy: "mgr-1",
      },
    });
    expect(updated.amount).toBe(1500);
  });

  it("saveDepositMatrix validates empty renames and negative amounts", async () => {
    mockCycleService.getOrCreateActiveCycle.mockResolvedValue({ id: "cycle-1" });

    await expect(
      saveDepositMatrix("mess-1", [{ from: "Cash 1", to: "   " }], [], "mgr-1")
    ).rejects.toThrow("Column name cannot be empty");

    await expect(
      saveDepositMatrix(
        "mess-1",
        [],
        [{ userId: "u1", columnName: "Cash 1", amount: -50 }],
        "mgr-1"
      )
    ).rejects.toThrow("Deposit amount cannot be negative");
  });

  it("saveDepositMatrix renames columns and upserts cells in a transaction", async () => {
    mockCycleService.getOrCreateActiveCycle.mockResolvedValue({ id: "cycle-1" });
    mockTx.deposit.findFirst.mockResolvedValueOnce({ id: "d1" }).mockResolvedValueOnce(null);

    await saveDepositMatrix(
      "mess-1",
      [{ from: "Cash 1", to: "bKash 1" }],
      [
        { userId: "u1", columnName: "bKash 1", amount: 1200 },
        { userId: "u2", columnName: "bKash 1", amount: 800 },
      ],
      "mgr-1"
    );

    expect(mockTx.deposit.updateMany).toHaveBeenCalledWith({
      where: { messId: "mess-1", cycleId: "cycle-1", columnName: "Cash 1" },
      data: { columnName: "bKash 1" },
    });
    expect(mockTx.deposit.update).toHaveBeenCalledWith({
      where: { id: "d1" },
      data: expect.objectContaining({ amount: 1200, recordedBy: "mgr-1" }),
    });
    expect(mockTx.deposit.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        messId: "mess-1",
        cycleId: "cycle-1",
        userId: "u2",
        columnName: "bKash 1",
        amount: 800,
        recordedBy: "mgr-1",
      }),
    });
  });
});
