import prisma from "../lib/prisma.js";
import { ApiError } from "../utils/apiError.js";

interface UpsertMealInput {
  userId: string;
  date: string; // ISO date, e.g. "2026-08-12"
  breakfast: number;
  lunch: number;
  dinner: number;
  recordedBy: string;
}

/** Manager-only: create or update a member's meal count for a given date. */
export async function upsertMeal(input: UpsertMealInput) {
  const { userId, date, breakfast, lunch, dinner, recordedBy } = input;

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target || target.status !== "APPROVED") {
    throw new ApiError(400, "Meals can only be recorded for approved members");
  }

  for (const [label, value] of Object.entries({ breakfast, lunch, dinner })) {
    if (value < 0) throw new ApiError(400, `${label} count cannot be negative`);
  }

  return prisma.meal.upsert({
    where: { userId_date: { userId, date: new Date(date) } },
    update: { breakfast, lunch, dinner, recordedBy },
    create: { userId, date: new Date(date), breakfast, lunch, dinner, recordedBy },
  });
}

export async function getMealsForUser(userId: string, month?: string) {
  const where: { userId: string; date?: { gte: Date; lt: Date } } = { userId };
  if (month) {
    where.date = monthRange(month);
  }
  return prisma.meal.findMany({ where, orderBy: { date: "asc" } });
}

export async function getAllMeals(month?: string) {
  const where: { date?: { gte: Date; lt: Date } } = {};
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
