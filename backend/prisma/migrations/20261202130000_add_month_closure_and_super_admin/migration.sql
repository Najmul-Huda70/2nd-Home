-- AlterTable
ALTER TABLE "users" ADD COLUMN "isSuperAdmin" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "month_closures" (
    "id" TEXT NOT NULL,
    "messId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "closedById" TEXT NOT NULL,
    "balancesJson" JSONB NOT NULL,
    "closedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "month_closures_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "month_closures_messId_month_key" ON "month_closures"("messId", "month");

-- AddForeignKey
ALTER TABLE "month_closures" ADD CONSTRAINT "month_closures_messId_fkey" FOREIGN KEY ("messId") REFERENCES "messes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
