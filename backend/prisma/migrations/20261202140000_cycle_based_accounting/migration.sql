-- CreateEnum
CREATE TYPE "CycleStatus" AS ENUM ('OPEN', 'CLOSED');

-- CreateTable
CREATE TABLE "mess_cycles" (
    "id" TEXT NOT NULL,
    "messId" TEXT NOT NULL,
    "cycleNumber" INTEGER NOT NULL,
    "managerId" TEXT NOT NULL,
    "label" TEXT,
    "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endDate" TIMESTAMP(3),
    "status" "CycleStatus" NOT NULL DEFAULT 'OPEN',
    "balancesJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mess_cycles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "mess_cycles_messId_cycleNumber_key" ON "mess_cycles"("messId", "cycleNumber");
CREATE INDEX "mess_cycles_messId_status_idx" ON "mess_cycles"("messId", "status");

-- AddForeignKey
ALTER TABLE "mess_cycles" ADD CONSTRAINT "mess_cycles_messId_fkey" FOREIGN KEY ("messId") REFERENCES "messes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "mess_cycles" ADD CONSTRAINT "mess_cycles_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill Cycle #1 for every existing mess that has a user
INSERT INTO "mess_cycles" ("id", "messId", "cycleNumber", "managerId", "startDate", "status")
SELECT
    'cycle-init-' || m."id",
    m."id",
    1,
    COALESCE(
        (SELECT u."id" FROM "users" u WHERE u."messId" = m."id" AND u."role" = 'MANAGER' ORDER BY u."createdAt" ASC LIMIT 1),
        (SELECT u."id" FROM "users" u WHERE u."messId" = m."id" ORDER BY u."createdAt" ASC LIMIT 1)
    ),
    m."createdAt",
    'OPEN'
FROM "messes" m
WHERE EXISTS (SELECT 1 FROM "users" u WHERE u."messId" = m."id");

-- Add cycleId to meals, deposits, expenses as nullable first, backfill, then set NOT NULL
ALTER TABLE "meals" ADD COLUMN "cycleId" TEXT;
UPDATE "meals" SET "cycleId" = 'cycle-init-' || "messId" WHERE "cycleId" IS NULL;
ALTER TABLE "meals" ALTER COLUMN "cycleId" SET NOT NULL;

ALTER TABLE "deposits" ADD COLUMN "cycleId" TEXT;
UPDATE "deposits" SET "cycleId" = 'cycle-init-' || "messId" WHERE "cycleId" IS NULL;
ALTER TABLE "deposits" ALTER COLUMN "cycleId" SET NOT NULL;

ALTER TABLE "expenses" ADD COLUMN "cycleId" TEXT;
UPDATE "expenses" SET "cycleId" = 'cycle-init-' || "messId" WHERE "cycleId" IS NULL;
ALTER TABLE "expenses" ALTER COLUMN "cycleId" SET NOT NULL;

-- Replace old meal unique index and old date indexes with cycle-scoped indexes
DROP INDEX IF EXISTS "meals_userId_date_key";
DROP INDEX IF EXISTS "meals_messId_date_idx";
DROP INDEX IF EXISTS "deposits_messId_date_idx";
DROP INDEX IF EXISTS "expenses_messId_date_idx";

CREATE UNIQUE INDEX "meals_cycleId_userId_date_key" ON "meals"("cycleId", "userId", "date");
CREATE INDEX "meals_messId_cycleId_date_idx" ON "meals"("messId", "cycleId", "date");
CREATE INDEX "deposits_messId_cycleId_date_idx" ON "deposits"("messId", "cycleId", "date");
CREATE INDEX "expenses_messId_cycleId_date_idx" ON "expenses"("messId", "cycleId", "date");

-- AddForeignKey
ALTER TABLE "meals" ADD CONSTRAINT "meals_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "mess_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "deposits" ADD CONSTRAINT "deposits_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "mess_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "mess_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Drop obsolete MonthClosure table
DROP TABLE IF EXISTS "month_closures";
