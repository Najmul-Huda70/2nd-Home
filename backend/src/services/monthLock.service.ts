import prisma from "../lib/prisma.js";
import { ApiError } from "../utils/apiError.js";

/** Extracts "YYYY-MM" from either a "YYYY-MM-DD" date or "YYYY-MM" string. */
export function toMonthKey(dateOrMonth: string): string {
  return dateOrMonth.slice(0, 7);
}

/** Returns the "YYYY-MM" immediately preceding the given month. */
export function previousMonthKey(month: string): string {
  const [year, mon] = month.split("-").map(Number);
  const d = new Date(Date.UTC(year, mon - 2, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Throws 403 if the month for this mess has already been closed by its Manager. */
export async function assertMonthOpen(messId: string, dateOrMonth: string) {
  const month = toMonthKey(dateOrMonth);
  const closure = await prisma.monthClosure.findUnique({
    where: { messId_month: { messId, month } },
  });
  if (closure) {
    throw new ApiError(403, `Month ${month} is locked. Reopen it before making changes.`);
  }
}
