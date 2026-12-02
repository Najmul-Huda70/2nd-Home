import { Request, Response } from "express";
import * as depositService from "../services/deposit.service.js";
import { ApiError } from "../utils/apiError.js";

/** Manager only */
export async function createDeposit(req: Request, res: Response) {
  const { userId, columnName, amount, date, note } = req.body ?? {};
  if (!userId || amount === undefined || !date) {
    throw new ApiError(400, "userId, amount, and date are required");
  }

  const deposit = await depositService.createDeposit({
    messId: req.user!.messId,
    userId,
    columnName: columnName ? String(columnName) : undefined,
    amount: Number(amount),
    date,
    note,
    recordedBy: req.user!.userId,
  });

  res.status(201).json({ success: true, data: deposit });
}

/** Manager only: rename columns and update deposit amounts (updates date to today) */
export async function saveDepositMatrix(req: Request, res: Response) {
  const { renames = [], updates = [] } = req.body ?? {};
  if (!Array.isArray(renames) || !Array.isArray(updates)) {
    throw new ApiError(400, "renames and updates must be arrays");
  }

  await depositService.saveDepositMatrix(
    req.user!.messId,
    renames,
    updates,
    req.user!.userId
  );
  res.json({ success: true, message: "Deposits updated" });
}

/** Manager only: create a 0-amount deposit column for all approved members */
export async function ensureDepositColumn(req: Request, res: Response) {
  const { columnName } = req.body ?? {};
  if (!columnName || !String(columnName).trim()) {
    throw new ApiError(400, "columnName is required");
  }

  const rows = await depositService.ensureDepositColumn(
    req.user!.messId,
    String(columnName),
    req.user!.userId
  );
  res.status(201).json({ success: true, data: rows });
}

/** Manager only: delete an entire deposit column in the active cycle */
export async function deleteDepositColumn(req: Request, res: Response) {
  const { columnName } = req.params;
  if (typeof columnName !== "string" || !columnName.trim()) {
    throw new ApiError(400, "Invalid columnName");
  }

  const result = await depositService.deleteDepositColumn(
    req.user!.messId,
    decodeURIComponent(columnName)
  );
  res.json({ success: true, data: result });
}

/** Approved members & Manager: Member x Cash Column matrix */
export async function getDepositMatrix(req: Request, res: Response) {
  const cycleId = req.query.cycleId as string | undefined;
  const matrix = await depositService.getDepositMatrix(req.user!.messId, cycleId);
  res.json({ success: true, data: matrix });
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
