-- CreateEnum
CREATE TYPE "MessPlan" AS ENUM ('FREE', 'PRO');
CREATE TYPE "PaymentMethod" AS ENUM ('BKASH', 'NAGAD');
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "messes" ADD COLUMN "plan" "MessPlan" NOT NULL DEFAULT 'FREE';
ALTER TABLE "messes" ADD COLUMN "proExpiresAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "payment_requests" (
    "id" TEXT NOT NULL,
    "messId" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "senderNumber" TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL DEFAULT 199,
    "months" INTEGER NOT NULL DEFAULT 1,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payment_requests_transactionId_key" ON "payment_requests"("transactionId");
CREATE INDEX "payment_requests_messId_status_idx" ON "payment_requests"("messId", "status");

-- AddForeignKey
ALTER TABLE "payment_requests" ADD CONSTRAINT "payment_requests_messId_fkey" FOREIGN KEY ("messId") REFERENCES "messes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
