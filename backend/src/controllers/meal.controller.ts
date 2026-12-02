import { Request, Response } from "express";
import * as mealService from "../services/meal.service.js";
import { ApiError } from "../utils/apiError.js";

/** Manager only */
export async function upsertMeal(req: Request, res: Response) {
  const { userId, date, points, breakfast = 0, lunch = 0, dinner = 0 } = req.body ?? {};
  if (!userId || !date) throw new ApiError(400, "userId and date are required");

  const resolvedBreakfast = points !== undefined ? Number(points) : Number(breakfast);
  const resolvedLunch = points !== undefined ? 0 : Number(lunch);
  const resolvedDinner = points !== undefined ? 0 : Number(dinner);

  const meal = await mealService.upsertMeal({
    messId: req.user!.messId,
    userId,
    date,
    breakfast: resolvedBreakfast,
    lunch: resolvedLunch,
    dinner: resolvedDinner,
    recordedBy: req.user!.userId,
  });

  res.status(200).json({ success: true, data: meal });
}

/** Manager only: create a 0-point row for every approved member on a date */
export async function ensureDateRow(req: Request, res: Response) {
  const { date } = req.body ?? {};
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(String(date))) {
    throw new ApiError(400, "date must be in YYYY-MM-DD format");
  }

  const rows = await mealService.ensureDateRow(
    req.user!.messId,
    String(date),
    req.user!.userId
  );
  res.status(201).json({ success: true, data: rows });
}

/** Manager only: save all member point entries for a single date */
export async function saveDateRow(req: Request, res: Response) {
  const { date, entries } = req.body ?? {};
  if (!date || !Array.isArray(entries)) {
    throw new ApiError(400, "date and entries array are required");
  }

  const saved = await mealService.saveDateRow(
    req.user!.messId,
    String(date),
    entries.map((e: { userId: string; points: number }) => ({
      userId: String(e.userId),
      points: Number(e.points),
    })),
    req.user!.userId
  );
  res.json({ success: true, data: saved });
}

/** Manager only: delete all meal entries for a date in the active cycle */
export async function deleteDateRow(req: Request, res: Response) {
  const { date } = req.params;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new ApiError(400, "Invalid date parameter (expected YYYY-MM-DD)");
  }

  const result = await mealService.deleteDateRow(req.user!.messId, date);
  res.json({ success: true, data: result });
}

/** Member: own meals. Manager: any member's meals via ?userId= */
export async function getMeals(req: Request, res: Response) {
  const cycleId = req.query.cycleId as string | undefined;
  const requestedUserId = req.query.userId as string | undefined;

  const isManager = req.user!.role === "MANAGER";
  const targetUserId = isManager && requestedUserId ? requestedUserId : req.user!.userId;

  const meals = await mealService.getMealsForUser(req.user!.messId, targetUserId, cycleId);
  res.json({ success: true, data: meals });
}

/** Manager only: full mess meal log for a given cycle */
export async function getAllMeals(req: Request, res: Response) {
  const cycleId = req.query.cycleId as string | undefined;
  const meals = await mealService.getAllMeals(req.user!.messId, cycleId);
  res.json({ success: true, data: meals });
}

/** Manager & Approved Members: Date x Member matrix for a cycle */
export async function getMealMatrix(req: Request, res: Response) {
  const cycleId = req.query.cycleId as string | undefined;
  const matrix = await mealService.getMealMatrix(req.user!.messId, cycleId);
  res.json({ success: true, data: matrix });
}
