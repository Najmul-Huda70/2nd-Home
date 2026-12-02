-- AlterTable: add paymentRef to messes and backfill existing messes with 6-char alphanumeric codes
ALTER TABLE "messes" ADD COLUMN "paymentRef" TEXT;
UPDATE "messes" SET "paymentRef" = UPPER(SUBSTR(MD5("id"), 1, 6)) WHERE "paymentRef" IS NULL;
ALTER TABLE "messes" ALTER COLUMN "paymentRef" SET NOT NULL;
CREATE UNIQUE INDEX "messes_paymentRef_key" ON "messes"("paymentRef");

-- AlterTable: add referenceCode to payment_requests and make senderNumber/transactionId optional
DROP INDEX IF EXISTS "payment_requests_transactionId_key";
ALTER TABLE "payment_requests" ADD COLUMN "referenceCode" TEXT;
UPDATE "payment_requests" SET "referenceCode" = COALESCE("transactionId", 'LEGACY') WHERE "referenceCode" IS NULL;
ALTER TABLE "payment_requests" ALTER COLUMN "referenceCode" SET NOT NULL;
ALTER TABLE "payment_requests" ALTER COLUMN "senderNumber" DROP NOT NULL;
ALTER TABLE "payment_requests" ALTER COLUMN "transactionId" DROP NOT NULL;
ALTER TABLE "payment_requests" ALTER COLUMN "amount" SET DEFAULT 100;
