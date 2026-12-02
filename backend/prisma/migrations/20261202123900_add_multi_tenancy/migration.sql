-- CreateTable
CREATE TABLE "messes" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "inviteCode" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "messes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "messes_inviteCode_key" ON "messes"("inviteCode");

-- Backfill existing single-tenant data into a default mess when rows exist
INSERT INTO "messes" ("id", "name", "inviteCode", "isDemo", "updatedAt")
SELECT 'default-demo-mess', '2nd Home Demo Mess', 'DEMO-2NDHOME', true, NOW()
WHERE EXISTS (SELECT 1 FROM "users")
ON CONFLICT DO NOTHING;

-- AlterTable: add messId as nullable first, backfill, then enforce NOT NULL
ALTER TABLE "users" ADD COLUMN "messId" TEXT;
UPDATE "users" SET "messId" = 'default-demo-mess' WHERE "messId" IS NULL;
ALTER TABLE "users" ALTER COLUMN "messId" SET NOT NULL;

ALTER TABLE "meals" ADD COLUMN "messId" TEXT;
UPDATE "meals" SET "messId" = 'default-demo-mess' WHERE "messId" IS NULL;
ALTER TABLE "meals" ALTER COLUMN "messId" SET NOT NULL;

ALTER TABLE "deposits" ADD COLUMN "messId" TEXT;
UPDATE "deposits" SET "messId" = 'default-demo-mess' WHERE "messId" IS NULL;
ALTER TABLE "deposits" ALTER COLUMN "messId" SET NOT NULL;

ALTER TABLE "expenses" ADD COLUMN "messId" TEXT;
UPDATE "expenses" SET "messId" = 'default-demo-mess' WHERE "messId" IS NULL;
ALTER TABLE "expenses" ALTER COLUMN "messId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "users_messId_idx" ON "users"("messId");
CREATE INDEX "meals_messId_date_idx" ON "meals"("messId", "date");
CREATE INDEX "deposits_messId_date_idx" ON "deposits"("messId", "date");
CREATE INDEX "expenses_messId_date_idx" ON "expenses"("messId", "date");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_messId_fkey" FOREIGN KEY ("messId") REFERENCES "messes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "meals" ADD CONSTRAINT "meals_messId_fkey" FOREIGN KEY ("messId") REFERENCES "messes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "deposits" ADD CONSTRAINT "deposits_messId_fkey" FOREIGN KEY ("messId") REFERENCES "messes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_messId_fkey" FOREIGN KEY ("messId") REFERENCES "messes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
