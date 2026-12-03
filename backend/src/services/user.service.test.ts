import { beforeEach, describe, expect, it, vi } from "vitest";

const mockPrisma = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  expense: {
    count: vi.fn(),
  },
}));

const mockCycleService = vi.hoisted(() => ({
  getOrCreateActiveCycle: vi.fn(),
}));

const mockCalcService = vi.hoisted(() => ({
  getMessSummary: vi.fn(),
  closeCurrentCycleAndStartNext: vi.fn(),
}));

vi.mock("../lib/prisma.js", () => ({ default: mockPrisma }));
vi.mock("./cycle.service.js", () => mockCycleService);
vi.mock("./calculation.service.js", () => mockCalcService);

import { removeMember } from "./user.service.js";

describe("user.service removeMember", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("prevents manager from removing themselves", async () => {
    await expect(removeMember("mess-1", "mgr-1", "mgr-1")).rejects.toThrow(
      "You cannot remove yourself"
    );
  });

  it("blocks mid-cycle removal when member has meals or deposits in active cycle", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "u2",
      name: "Arif",
      messId: "mess-1",
      status: "APPROVED",
    });
    mockCycleService.getOrCreateActiveCycle.mockResolvedValue({ id: "cycle-2" });
    mockPrisma.expense.count.mockResolvedValue(0);
    mockCalcService.getMessSummary.mockResolvedValue({
      perMember: [{ userId: "u2", meals: 3, deposit: 0, openingBalance: 100 }],
    });

    await expect(removeMember("mess-1", "mgr-1", "u2")).rejects.toThrow(
      "Cannot remove a member mid-cycle"
    );
    expect(mockPrisma.user.update).not.toHaveBeenCalled();
  });

  it("removes member in fresh cycle and returns settled opening balance", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "u2",
      name: "Arif",
      messId: "mess-1",
      status: "APPROVED",
    });
    mockCycleService.getOrCreateActiveCycle.mockResolvedValue({ id: "cycle-2" });
    mockPrisma.expense.count.mockResolvedValue(0);
    mockCalcService.getMessSummary.mockResolvedValue({
      perMember: [{ userId: "u2", meals: 0, deposit: 0, openingBalance: 250 }],
    });
    mockPrisma.user.update.mockResolvedValue({ id: "u2", status: "REMOVED" });

    const res = await removeMember("mess-1", "mgr-1", "u2");

    expect(mockPrisma.user.update).toHaveBeenCalledWith({
      where: { id: "u2" },
      data: { status: "REMOVED" },
    });
    expect(res).toEqual({
      id: "u2",
      name: "Arif",
      settledOpeningBalance: 250,
    });
  });
});
