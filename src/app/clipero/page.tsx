import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck, Compass, Trophy, TriangleAlert } from "lucide-react";
import { DailyBarChart } from "@/components/charts/daily-bar-chart";
import { TikTokCard } from "@/components/clipper/tiktok-card";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/guards";
import { formatDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatCompactNumber, formatNumber, formatUSD } from "@/lib/money";
import { getTikTokClient } from "@/lib/tiktok";
import { cn } from "@/lib/utils";
import { getWallet } from "@/server/payouts/service";
import { getClipperRanking, getClipperStats, getDailyViews } from "@/server/stats/service";

export const metadata: Metadata = { title: "Panel de clipero" };
export const dynamic = "force-dynamic";

const TIKTOK_MESSAGES: Record<string, { ok: boolean; text: string }> = {
  conectado: { ok: true, text: "¡Listo! Tu cuenta de TikTok quedó conectada." },
  cancelado: { ok: false, text: "Cancelaste la conexión con TikTok." },
  "estado-invalido": {
    ok: false,
    text: "La conexión expiró o no es válida. Intenta conectar de nuevo.",
  },
  "ya-vinculada": {
    ok: false,
    text: "Esa cuenta de TikTok ya está vinculada a otro clipero en Cliply.",
  },
  "sin-sesion": { ok: false, text: "Tu sesión expiró. Inicia sesión e intenta de nuevo." },
  error: { ok: false, text: "No pudimos conectar con TikTok. Intenta de nuevo en unos minutos." },
};

export default async function CliperoPage({
  searchParams,
}: {
  searchParams: Promise<{ tiktok?: string }>;
}) {
  const user = await requireRole("CLIPPER");
  const { tiktok } = await searchParams;
  const notice = tiktok ? TIKTOK_MESSAGES[tiktok] : undefined;

  const [account, activeCampaigns, wallet, stats, daily, ranking] = await Promise.all([
    db.socialAccount.findFirst({
      where: { clipperId: user.id, platform: "TIKTOK", status: { in: ["ACTIVE", "EXPIRED"] } },
      orderBy: { connectedAt: "desc" },
    }),
    db.campaign.count({ where: { status: "ACTIVE", endsAt: { gte: new Date() } } }),
    getWallet(user.id),
    getClipperStats(user.id),
    getDailyViews({ clipperId: user.id }, 14),
    getClipperRanking(10),
  ]);
  const kpis = [
    {
      label: "Dinero disponible",
      value: formatUSD(wallet.availableCents),
      hint: "Verificado en el ledger",
      accent: true,
    },
    { label: "Reteniendo", value: formatUSD(wallet.holdingCents), hint: "En período de retención" },
    {
      label: "Vistas verificadas",
      value: formatNumber(stats.verifiedViews),
      hint: "Medidas con la API oficial",
    },
    {
      label: "Clips este mes",
      value: formatNumber(stats.clipsMonth),
      hint: `${stats.clipsWeek} esta semana`,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Hola, ${user.name?.split(" ")[0] ?? "clipero"}`}
        description="Crea clips, publícalos en tu TikTok y gana por cada mil vistas verificadas."
      />

      {notice && (
        <div
          role="status"
          className={
            notice.ok
              ? "border-success/40 bg-success/5 rounded-2xl border p-4 text-sm"
              : "border-destructive/40 bg-destructive/5 rounded-2xl border p-4 text-sm"
          }
        >
          {notice.ok ? (
            <CircleCheck className="text-success mr-1.5 inline size-4" aria-hidden="true" />
          ) : (
            <TriangleAlert className="text-destructive mr-1.5 inline size-4" aria-hidden="true" />
          )}
          {notice.text}
        </div>
      )}

      <TikTokCard
        mode={getTikTokClient().mode}
        account={
          account
            ? {
                username: account.username,
                followers: formatNumber(account.followerCount),
                connectedAt: formatDate(account.connectedAt),
                isMock: account.isMock,
                expired: account.status === "EXPIRED",
              }
            : null
        }
      />

      <section aria-labelledby="stats-title">
        <h2 id="stats-title" className="sr-only">
          Tu resumen
        </h2>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {kpis.map((k) => (
            <div
              key={k.label}
              className={cn(
                "bg-card rounded-2xl border p-4",
                k.accent ? "border-success/40" : "border-border",
              )}
            >
              <dt className="text-muted-foreground text-xs">{k.label}</dt>
              <dd className="font-heading mt-1 text-2xl font-semibold tabular-nums">{k.value}</dd>
              <p className="text-muted-foreground mt-1 text-xs">{k.hint}</p>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <section
          className="border-border bg-card rounded-2xl border p-5"
          aria-labelledby="views-title"
        >
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="views-title" className="font-semibold">
              Vistas verificadas por día{" "}
              <span className="text-muted-foreground text-sm font-normal">· 14 días</span>
            </h2>
            <p className="text-muted-foreground text-xs">
              {stats.approvedClips} aprobados · {stats.pendingClips} en revisión ·{" "}
              {stats.rejectedClips} rechazados
            </p>
          </div>
          <DailyBarChart
            data={daily.map((d) => ({ day: d.day, value: d.views }))}
            format={formatNumber}
            label="Vistas verificadas"
            emptyText="Cuando tus clips aprobados sumen vistas, las verás aquí."
          />
        </section>

        <section
          className="border-border bg-card rounded-2xl border p-5"
          aria-labelledby="ranking-title"
        >
          <h2 id="ranking-title" className="mb-3 flex items-center gap-2 font-semibold">
            <Trophy className="size-4" aria-hidden="true" /> Ranking de cliperos
          </h2>
          {ranking.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Aún no hay vistas verificadas. ¡El primer lugar está libre!
            </p>
          ) : (
            <ol className="space-y-1 text-sm">
              {ranking.map((r, i) => (
                <li
                  key={r.userId}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-2 py-1.5",
                    r.userId === user.id && "bg-accent text-accent-foreground",
                  )}
                >
                  <span className="text-muted-foreground w-5 text-right tabular-nums">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {r.username ? `@${r.username}` : (r.name ?? "Clipero")}
                      {r.userId === user.id && " (tú)"}
                    </span>
                    <span className="text-muted-foreground block font-mono text-[11px]">
                      {r.publicCode}
                    </span>
                  </span>
                  <span className="font-semibold tabular-nums">{formatCompactNumber(r.views)}</span>
                </li>
              ))}
            </ol>
          )}
          {!user.showInRanking && (
            <p className="text-muted-foreground mt-3 text-xs">
              Estás oculto del ranking. Puedes cambiarlo en{" "}
              <Link href="/cuenta/privacidad" className="underline underline-offset-4">
                Privacidad
              </Link>
              .
            </p>
          )}
        </section>
      </div>

      <section className="border-border bg-card flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">
            {activeCampaigns === 0
              ? "Por ahora no hay campañas activas"
              : activeCampaigns === 1
                ? "Hay 1 campaña activa"
                : `Hay ${activeCampaigns} campañas activas`}
          </h2>
          <p className="text-muted-foreground text-sm">
            Elige una, crea tu clip con su material y envíalo cuando esté publicado.
          </p>
        </div>
        <Button asChild className="h-10">
          <Link href="/clipero/campanas">
            <Compass /> Explorar campañas
          </Link>
        </Button>
      </section>
    </div>
  );
}
