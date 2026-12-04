-- Resumen de campaña (IA) guardado para no regenerarlo en cada visita.
ALTER TABLE "Campaign" ADD COLUMN "aiSummary" JSONB;
ALTER TABLE "Campaign" ADD COLUMN "aiSummaryAt" TIMESTAMP(3);
