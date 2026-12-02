import { Request, Response } from "express";
import * as expenseService from "../services/expense.service.js";
import { ApiError } from "../utils/apiError.js";

const VALID_TYPES = ["BAZAAR", "RENT", "UTILITY", "SALARY", "OTHER"];

/** Manager only */
export async function createExpense(req: Request, res: Response) {
  const { type = "BAZAAR", amount, date, description, recordedById } = req.body ?? {};

  if (!VALID_TYPES.includes(type)) {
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
    recordedById: recordedById ? String(recordedById) : req.user!.userId,
  });

  res.status(201).json({ success: true, data: expense });
}

/** Manager only: batch update amounts and notes (sets date to today) */
export async function batchUpdateExpenses(req: Request, res: Response) {
  const { updates = [] } = req.body ?? {};
  if (!Array.isArray(updates)) {
    throw new ApiError(400, "updates must be an array");
  }

  await expenseService.batchUpdateExpenses(
    req.user!.messId,
    updates.map((u: { id: string; amount: number; description?: string }) => ({
      id: String(u.id),
      amount: Number(u.amount),
      description: u.description !== undefined ? String(u.description) : undefined,
    }))
  );

  res.json({ success: true, message: "Expenses updated" });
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
