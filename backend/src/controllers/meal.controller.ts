import { Request, Response } from "express";
import * as mealService from "../services/meal.service.js";
import { ApiError } from "../utils/apiError.js";

/** Manager only */
export async function upsertMeal(req: Request, res: Response) {
  const { userId, date, breakfast = 0, lunch = 0, dinner = 0 } = req.body ?? {};
  if (!userId || !date) throw new ApiError(400, "userId and date are required");

  const meal = await mealService.upsertMeal({
    messId: req.user!.messId,
    userId,
    date,
    breakfast: Number(breakfast),
    lunch: Number(lunch),
    dinner: Number(dinner),
    recordedBy: req.user!.userId,
  });

  res.status(200).json({ success: true, data: meal });
}

/** Approved member: toggle/set own meal for today or future dates */
export async function upsertSelfMeal(req: Request, res: Response) {
  const { date, breakfast = 0, lunch = 0, dinner = 0 } = req.body ?? {};
  if (!date) throw new ApiError(400, "date is required");

  const todayIso = new Date().toISOString().slice(0, 10);
  if (String(date) < todayIso) {
    throw new ApiError(403, "Members can only update meals for today or upcoming dates");
  }

  const meal = await mealService.upsertMeal({
    messId: req.user!.messId,
    userId: req.user!.userId,
    date,
    breakfast: Number(breakfast),
    lunch: Number(lunch),
    dinner: Number(dinner),
    recordedBy: req.user!.userId,
  });

  res.status(200).json({ success: true, data: meal });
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
