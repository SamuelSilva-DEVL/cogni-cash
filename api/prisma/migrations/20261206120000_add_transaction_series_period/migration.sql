-- AlterTable
ALTER TABLE "transactions" ADD COLUMN "series_id" TEXT;
ALTER TABLE "transactions" ADD COLUMN "period_year" INTEGER;
ALTER TABLE "transactions" ADD COLUMN "period_month" INTEGER;

UPDATE "transactions"
SET
  "series_id" = "id",
  "period_year" = EXTRACT(YEAR FROM (("date" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Sao_Paulo'))::integer,
  "period_month" = EXTRACT(MONTH FROM (("date" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Sao_Paulo'))::integer;

ALTER TABLE "transactions" ALTER COLUMN "series_id" SET NOT NULL;
ALTER TABLE "transactions" ALTER COLUMN "period_year" SET NOT NULL;
ALTER TABLE "transactions" ALTER COLUMN "period_month" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "transactions_series_id_period_year_period_month_key" ON "transactions"("series_id", "period_year", "period_month");
