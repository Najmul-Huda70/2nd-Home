import { Request, Response } from "express";
import * as depositService from "../services/deposit.service.js";
import { ApiError } from "../utils/apiError.js";

/** Manager only */
export async function createDeposit(req: Request, res: Response) {
  const { userId, amount, date, note } = req.body ?? {};
  if (!userId || amount === undefined || !date) {
    throw new ApiError(400, "userId, amount, and date are required");
  }

  const deposit = await depositService.createDeposit({
    messId: req.user!.messId,
    userId,
    amount: Number(amount),
    date,
    note,
    recordedBy: req.user!.userId,
  });

  res.status(201).json({ success: true, data: deposit });
}

/** Member: own deposits. Manager: any member's via ?userId=, or all via /all */
export async function getDeposits(req: Request, res: Response) {
  const cycleId = req.query.cycleId as string | undefined;
  const requestedUserId = req.query.userId as string | undefined;
  const isManager = req.user!.role === "MANAGER";
  const targetUserId = isManager && requestedUserId ? requestedUserId : req.user!.userId;

  const deposits = await depositService.listDepositsForUser(
    req.user!.messId,
    targetUserId,
    cycleId
  );
  res.json({ success: true, data: deposits });
}

/** Manager only */
export async function getAllDeposits(req: Request, res: Response) {
  const cycleId = req.query.cycleId as string | undefined;
  const deposits = await depositService.listAllDeposits(req.user!.messId, cycleId);
  res.json({ success: true, data: deposits });
}
