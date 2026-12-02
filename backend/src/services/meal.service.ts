import prisma from "../lib/prisma.js";
import { ApiError } from "../utils/apiError.js";
import { assertMonthOpen } from "./monthLock.service.js";

interface UpsertMealInput {
  messId: string;
  userId: string;
  date: string; // ISO date, e.g. "2026-08-12"
  breakfast: number;
  lunch: number;
  dinner: number;
  recordedBy: string;
}

/** Manager-only: create or update a member's meal count for a given date. */
export async function upsertMeal(input: UpsertMealInput) {
  const { messId, userId, date, breakfast, lunch, dinner, recordedBy } = input;

  await assertMonthOpen(messId, date);

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target || target.messId !== messId || target.status !== "APPROVED") {
    throw new ApiError(400, "Meals can only be recorded for approved members of your mess");
  }

  for (const [label, value] of Object.entries({ breakfast, lunch, dinner })) {
    if (value < 0) throw new ApiError(400, `${label} count cannot be negative`);
  }

  return prisma.meal.upsert({
    where: { userId_date: { userId, date: new Date(date) } },
    update: { breakfast, lunch, dinner, recordedBy },
    create: { messId, userId, date: new Date(date), breakfast, lunch, dinner, recordedBy },
  });
}

export async function getMealsForUser(messId: string, userId: string, month?: string) {
  const where: { messId: string; userId: string; date?: { gte: Date; lt: Date } } = {
    messId,
    userId,
  };
  if (month) {
    where.date = monthRange(month);
  }
  return prisma.meal.findMany({ where, orderBy: { date: "asc" } });
}

export async function getAllMeals(messId: string, month?: string) {
  const where: { messId: string; date?: { gte: Date; lt: Date } } = { messId };
  if (month) where.date = monthRange(month);

  return prisma.meal.findMany({
    where,
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: [{ date: "asc" }, { user: { name: "asc" } }],
  });
}

/** Converts "2026-08" into a [start, end) Date range for the whole month. */
function monthRange(month: string) {
  const [year, mon] = month.split("-").map(Number);
  const start = new Date(Date.UTC(year, mon - 1, 1));
  const end = new Date(Date.UTC(year, mon, 1));
  return { gte: start, lt: end };
}
