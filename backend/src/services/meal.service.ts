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

/** Ensures a 0-point row exists for every approved member on the given date. */
export async function ensureDateRow(messId: string, date: string, recordedBy: string) {
  const activeCycle = await getOrCreateActiveCycle(messId);
  const members = await prisma.user.findMany({
    where: { messId, status: "APPROVED" },
    select: { id: true },
  });

  if (members.length === 0) return [];

  const targetDate = new Date(date);
  await prisma.meal.createMany({
    data: members.map((m) => ({
      messId,
      cycleId: activeCycle.id,
      userId: m.id,
      date: targetDate,
      breakfast: 0,
      lunch: 0,
      dinner: 0,
      recordedBy,
    })),
    skipDuplicates: true,
  });

  return prisma.meal.findMany({
    where: { messId, cycleId: activeCycle.id, date: targetDate },
  });
}

/** Batch-saves point values for all provided members on a single date. */
export async function saveDateRow(
  messId: string,
  date: string,
  entries: Array<{ userId: string; points: number }>,
  recordedBy: string
) {
  const activeCycle = await getOrCreateActiveCycle(messId);
  const targetDate = new Date(date);

  for (const entry of entries) {
    if (entry.points < 0 || Number.isNaN(entry.points)) {
      throw new ApiError(400, "Points cannot be negative");
    }
  }

  return prisma.$transaction(
    entries.map((entry) =>
      prisma.meal.upsert({
        where: {
          cycleId_userId_date: {
            cycleId: activeCycle.id,
            userId: entry.userId,
            date: targetDate,
          },
        },
        update: {
          breakfast: entry.points,
          lunch: 0,
          dinner: 0,
          recordedBy,
        },
        create: {
          messId,
          cycleId: activeCycle.id,
          userId: entry.userId,
          date: targetDate,
          breakfast: entry.points,
          lunch: 0,
          dinner: 0,
          recordedBy,
        },
      })
    )
  );
}

/** Deletes all meal entries for a specific date in the current OPEN cycle. */
export async function deleteDateRow(messId: string, date: string) {
  const activeCycle = await getOrCreateActiveCycle(messId);
  const targetDate = new Date(date);

  const result = await prisma.meal.deleteMany({
    where: {
      messId,
      cycleId: activeCycle.id,
      date: targetDate,
    },
  });

  return { deletedCount: result.count };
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
    orderBy: [{ date: "desc" }, { user: { name: "asc" } }],
  });
}

export async function getMealMatrix(messId: string, cycleId?: string) {
  const cycle = await resolveCycle(messId, cycleId);
  const [members, meals] = await Promise.all([
    prisma.user.findMany({
      where: { messId, status: "APPROVED" },
      select: { id: true, name: true, role: true },
      orderBy: { name: "asc" },
    }),
    prisma.meal.findMany({
      where: { messId, cycleId: cycle.id },
      orderBy: [{ date: "desc" }],
    }),
  ]);

  return { cycle, members, meals };
}
