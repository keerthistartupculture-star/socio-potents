-- Pilot feedback on the report: which starting option the student would try first, and why.
ALTER TABLE "reports" ADD COLUMN "tryFirstChoice" TEXT;
ALTER TABLE "reports" ADD COLUMN "tryFirstReason" TEXT;
ALTER TABLE "reports" ADD COLUMN "tryFirstAt" TIMESTAMP(3);
