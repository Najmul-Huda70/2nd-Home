import { Request, Response } from "express";
import * as expenseService from "../services/expense.service.js";
import { ApiError } from "../utils/apiError.js";

const VALID_TYPES = ["BAZAAR", "RENT", "UTILITY", "SALARY", "OTHER"];

/** Manager only */
export async function createExpense(req: Request, res: Response) {
  const { type, amount, date, description } = req.body ?? {};

  if (!type || !VALID_TYPES.includes(type)) {
    throw new ApiError(400, `type must be one of: ${VALID_TYPES.join(", ")}`);
  }
  if (amount === undefined || !date) {
    throw new ApiError(400, "amount and date are required");
  }

  const expense = await expenseService.createExpense({
    messId: req.user!.messId,
    type,
    amount: Number(amount),
    date,
    description,
    recordedById: req.user!.userId,
  });

  res.status(201).json({ success: true, data: expense });
}

/** Manager & Member (read-only) */
export async function getExpenses(req: Request, res: Response) {
  const cycleId = req.query.cycleId as string | undefined;
  const expenses = await expenseService.listExpenses(req.user!.messId, cycleId);
  res.json({ success: true, data: expenses });
}

/** Manager only */
export async function removeExpense(req: Request, res: Response) {
  const { id } = req.params;
  if (typeof id !== "string") throw new ApiError(400, "Invalid expense id");
  await expenseService.deleteExpense(req.user!.messId, id);
  res.json({ success: true, message: "Expense deleted" });
}
