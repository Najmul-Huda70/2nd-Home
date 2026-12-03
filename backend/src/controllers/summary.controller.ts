import { Request, Response } from "express";
import * as calc from "../services/calculation.service.js";
import * as cycleService from "../services/cycle.service.js";
import { ApiError } from "../utils/apiError.js";

/** List all accounting cycles for the mess (active + historical) */
export async function getCycles(req: Request, res: Response) {
  await cycleService.getOrCreateActiveCycle(req.user!.messId);
  const cycles = await cycleService.listCycles(req.user!.messId);
  res.json({ success: true, data: cycles });
}

/** Manager & Member (read-only): full mess-wide financial summary for a cycle */
export async function getMessSummary(req: Request, res: Response) {
  const cycleId = req.query.cycleId as string | undefined;
  const summary = await calc.getMessSummary(req.user!.messId, cycleId);
  res.json({ success: true, data: summary });
}

/** Member: own balance. Manager: any member's via ?userId= */
export async function getMyBalance(req: Request, res: Response) {
  const cycleId = req.query.cycleId as string | undefined;
  const requestedUserId = req.query.userId as string | undefined;
  const isManager = req.user!.role === "MANAGER";
  const targetUserId = isManager && requestedUserId ? requestedUserId : req.user!.userId;

  const balance = await calc.getUserBalance(req.user!.messId, targetUserId, cycleId);
  if (!balance) throw new ApiError(404, "No balance record found for this member/cycle");

  res.json({ success: true, data: balance });
}

/** Manager & Member: cycle-wise meal rate trend for Overview chart */
export async function getCycleTrend(req: Request, res: Response) {
  await cycleService.getOrCreateActiveCycle(req.user!.messId);
  const trend = await calc.getCycleTrend(req.user!.messId);
  res.json({ success: true, data: trend });
}

/** Manager only: close current OPEN cycle and immediately start the next cycle */
export async function closeCycle(req: Request, res: Response) {
  const { label } = req.body ?? {};
  const result = await calc.closeCurrentCycleAndStartNext(
    req.user!.messId,
    undefined,
    label
  );
  res.status(201).json({
    success: true,
    message: `Cycle #${result.closedCycle.cycleNumber} closed. Cycle #${result.nextCycle.cycleNumber} is now active.`,
    data: result,
  });
}
