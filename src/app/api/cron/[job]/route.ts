import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { getTikTokClient } from "@/lib/tiktok";
import { JOB_NAMES, runJob, type JobName } from "@/server/jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Compatible con Vercel Cron: envía `Authorization: Bearer <CRON_SECRET>`. */
function authorized(req: NextRequest): boolean {
  if (!env.CRON_SECRET) return false;
  const header = req.headers.get("authorization") ?? "";
  const expected = Buffer.from(`Bearer ${env.CRON_SECRET}`);
  const got = Buffer.from(header);
  return got.length === expected.length && timingSafeEqual(got, expected);
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ job: string }> }) {
  if (!env.CRON_SECRET) {
    return NextResponse.json({ error: "CRON_SECRET no está configurado" }, { status: 503 });
  }
  if (!authorized(req)) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const { job } = await params;
  if (!(JOB_NAMES as readonly string[]).includes(job)) {
    return NextResponse.json({ error: "Job desconocido" }, { status: 404 });
  }
  try {
    const result = await runJob(job as JobName, {
      tiktok: getTikTokClient(),
      holdDays: env.HOLD_DAYS,
      snapshotIntervalHours: env.SNAPSHOT_INTERVAL_HOURS,
    });
    return NextResponse.json({ ok: true, job, result });
  } catch (e) {
    console.error(`[cron:${job}]`, e instanceof Error ? e.name : "error");
    return NextResponse.json({ ok: false, error: "El job falló" }, { status: 500 });
  }
}
