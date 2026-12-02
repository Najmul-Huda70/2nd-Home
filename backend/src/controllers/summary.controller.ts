import { Request, Response } from "express";
import * as calc from "../services/calculation.service.js";
import { ApiError } from "../utils/apiError.js";

function currentMonth() {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Manager & Member (read-only): full mess-wide financial summary */
export async function getMessSummary(req: Request, res: Response) {
  const month = (req.query.month as string) || currentMonth();
  if (!/^\d{4}-\d{2}$/.test(month)) {
    throw new ApiError(400, "month must be in YYYY-MM format");
  }

  const summary = await calc.getMessSummary(req.user!.messId, month);
  res.json({ success: true, data: summary });
}

/** Member: own balance. Manager: any member's via ?userId= */
export async function getMyBalance(req: Request, res: Response) {
  const month = (req.query.month as string) || currentMonth();
  const requestedUserId = req.query.userId as string | undefined;
  const isManager = req.user!.role === "MANAGER";
  const targetUserId = isManager && requestedUserId ? requestedUserId : req.user!.userId;

  const balance = await calc.getUserBalance(req.user!.messId, targetUserId, month);
  if (!balance) throw new ApiError(404, "No balance record found for this member/month");

  res.json({ success: true, data: balance });
}

/** Manager only: lock a month and snapshot closing balances for carry-forward */
export async function closeMonth(req: Request, res: Response) {
  const month = (req.body?.month as string) || currentMonth();
  if (!/^\d{4}-\d{2}$/.test(month)) {
    throw new ApiError(400, "month must be in YYYY-MM format");
  }

  const closure = await calc.closeMonth(req.user!.messId, month, req.user!.userId);
  res.status(201).json({ success: true, message: `Month ${month} locked`, data: closure });
}

/** Manager only: unlock a previously closed month */
export async function reopenMonth(req: Request, res: Response) {
  const month = (req.body?.month as string) || currentMonth();
  if (!/^\d{4}-\d{2}$/.test(month)) {
    throw new ApiError(400, "month must be in YYYY-MM format");
  }

  await calc.reopenMonth(req.user!.messId, month);
  res.json({ success: true, message: `Month ${month} reopened` });
}
