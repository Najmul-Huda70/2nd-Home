import prisma from "../lib/prisma.js";
import { ApiError } from "../utils/apiError.js";
import { getOrCreateActiveCycle, resolveCycle } from "./cycle.service.js";

interface UpsertMealInput {
  messId: string;
  userId: string;
  date: string; // ISO date, e.g. "2026-08-12"
  breakfast: number;
  lunch: number;
  dinner: number;
  recordedBy: string;
}

/** Records or updates a meal in the mess's current OPEN cycle. */
export async function upsertMeal(input: UpsertMealInput) {
  const { messId, userId, date, breakfast, lunch, dinner, recordedBy } = input;

  const activeCycle = await getOrCreateActiveCycle(messId);

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target || target.messId !== messId || target.status !== "APPROVED") {
    throw new ApiError(400, "Meals can only be recorded for approved members of your mess");
  }

  for (const [label, value] of Object.entries({ breakfast, lunch, dinner })) {
    if (value < 0) throw new ApiError(400, `${label} count cannot be negative`);
  }

  return prisma.meal.upsert({
    where: {
      cycleId_userId_date: {
        cycleId: activeCycle.id,
        userId,
        date: new Date(date),
      },
    },
    update: { breakfast, lunch, dinner, recordedBy },
    create: {
      messId,
      cycleId: activeCycle.id,
      userId,
      date: new Date(date),
      breakfast,
      lunch,
      dinner,
      recordedBy,
    },
  });
}

export async function getMealsForUser(messId: string, userId: string, cycleId?: string) {
  const cycle = await resolveCycle(messId, cycleId);
  return prisma.meal.findMany({
    where: { messId, cycleId: cycle.id, userId },
    orderBy: { date: "asc" },
  });
}

export async function getAllMeals(messId: string, cycleId?: string) {
  const cycle = await resolveCycle(messId, cycleId);
  return prisma.meal.findMany({
    where: { messId, cycleId: cycle.id },
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: [{ date: "asc" }, { user: { name: "asc" } }],
  });
}
