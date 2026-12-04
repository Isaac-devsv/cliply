import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck, Compass, TriangleAlert } from "lucide-react";
import { TikTokCard } from "@/components/clipper/tiktok-card";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/guards";
import { formatDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatNumber } from "@/lib/money";
import { getTikTokClient } from "@/lib/tiktok";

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

  const [account, counts, activeCampaigns] = await Promise.all([
    db.socialAccount.findFirst({
      where: { clipperId: user.id, platform: "TIKTOK", status: { in: ["ACTIVE", "EXPIRED"] } },
      orderBy: { connectedAt: "desc" },
    }),
    db.submission.groupBy({
      by: ["status"],
      where: { clipperId: user.id },
      _count: { _all: true },
    }),
    db.campaign.count({ where: { status: "ACTIVE", endsAt: { gte: new Date() } } }),
  ]);
  const count = (s: string[]) =>
    counts.filter((c) => s.includes(c.status)).reduce((a, c) => a + c._count._all, 0);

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
          Tus clips
        </h2>
        <dl className="grid gap-3 sm:grid-cols-3">
          {[
            { label: "En revisión", value: count(["PENDING_AI", "PENDING_REVIEW", "FLAGGED"]) },
            { label: "Aprobados", value: count(["APPROVED"]) },
            { label: "Rechazados", value: count(["REJECTED"]) },
          ].map((s) => (
            <div key={s.label} className="border-border bg-card rounded-2xl border p-4">
              <dt className="text-muted-foreground text-xs">{s.label}</dt>
              <dd className="font-heading text-2xl font-semibold tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="border-border bg-card flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">
            {activeCampaigns === 1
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
