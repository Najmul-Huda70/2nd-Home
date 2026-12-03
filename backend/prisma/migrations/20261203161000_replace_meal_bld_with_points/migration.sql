-- AlterTable
ALTER TABLE "meals" ADD COLUMN "points" DOUBLE PRECISION NOT NULL DEFAULT 0;

UPDATE "meals" SET "points" = COALESCE("breakfast", 0) + COALESCE("lunch", 0) + COALESCE("dinner", 0);

ALTER TABLE "meals" DROP COLUMN "breakfast",
DROP COLUMN "lunch",
DROP COLUMN "dinner";
