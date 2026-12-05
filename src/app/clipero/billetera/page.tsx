import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Banknote, Clock, ShieldAlert, Wallet } from "lucide-react";
import { DailyBarChart } from "@/components/charts/daily-bar-chart";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth/guards";
import { formatDate, formatDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { formatNumber, formatUSD } from "@/lib/money";
import { maskPayoutDetails, PAYOUT_STATUS_LABELS } from "@/lib/payouts/schema";
import { getIdentity } from "@/server/identity/service";
import { getPayoutDetails, getWallet } from "@/server/payouts/service";
import { getClipperStats, getDailyEarnings, getEarningsByCampaign } from "@/server/stats/service";
import { PayoutMethodForm, PayoutRequestForm } from "./wallet-forms";

export const metadata: Metadata = { title: "Dinero" };
export const dynamic = "force-dynamic";

const EARNING_LABELS = {
  HOLDING: "Reteniendo",
  AVAILABLE: "Disponible",
  VOIDED: "Anulada",
} as const;

export default async function BilleteraPage() {
  const user = await requireRole("CLIPPER");
  const [wallet, details, earnings, payouts, stats, daily, byCampaign, identity] =
    await Promise.all([
      getWallet(user.id),
      getPayoutDetails(user.id),
      db.earning.findMany({
        where: { clipperId: user.id },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { submission: { select: { campaign: { select: { title: true } } } } },
      }),
      db.payout.findMany({
        where: { clipperId: user.id },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      getClipperStats(user.id),
      getDailyEarnings(user.id, 30),
      getEarningsByCampaign(user.id),
      getIdentity(user.id),
    ]);
  const identityStatus = identity?.status ?? null;
  const openPayout = payouts.find((p) => p.status === "REQUESTED" || p.status === "PROCESSING");
  const nextRelease = earnings
    .filter((e) => e.status === "HOLDING")
    .sort((a, b) => a.releaseAt.getTime() - b.releaseAt.getTime())[0];

  const paidClips = byCampaign.reduce((a, c) => a + c.clips, 0);
  let disabledReason: string | null = null;
  if (!details) disabledReason = "Agrega tus datos de pago para poder retirar.";
  else if (identityStatus !== "APPROVED")
    disabledReason =
      identityStatus === "PENDING"
        ? "Estamos revisando tu identidad. Podrás retirar en cuanto la aprobemos."
        : "Verifica tu identidad para poder retirar.";
  else if (openPayout)
    disabledReason = `Tienes un retiro de ${formatUSD(openPayout.amountCents)} en proceso. Podrás pedir otro cuando se pague.`;
  else if (wallet.availableCents < env.MIN_PAYOUT_CENTS)
    disabledReason = `Podrás retirar cuando tengas al menos ${formatUSD(env.MIN_PAYOUT_CENTS)} disponibles.`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tu dinero"
        description={`Lo que ganaste, en claro. Cada ganancia queda retenida ${env.HOLD_DAYS} días mientras verificamos que las vistas son reales; después pasa a disponible.`}
        actions={
          <Button asChild className="h-10">
            <a href="#retirar">
              <Banknote /> Retirar
            </a>
          </Button>
        }
      />

      {identityStatus !== "APPROVED" && (
        <Link
          href="/clipero/verificacion"
          className="border-warning/50 bg-warning/10 hover:bg-warning/20 flex flex-col gap-3 rounded-2xl border p-4 text-sm transition-colors sm:flex-row sm:items-center"
        >
          <ShieldAlert className="size-5 shrink-0" aria-hidden="true" />
          <span className="flex-1">
            {identityStatus === "PENDING" ? (
              <>
                <strong>Tu identidad está en revisión.</strong> Te avisaremos cuando puedas retirar.
              </>
            ) : identityStatus === "REJECTED" ? (
              <>
                <strong>Tu verificación fue rechazada.</strong> Revisa el motivo y envíala de nuevo.
              </>
            ) : (
              <>
                <strong>Verifica tu identidad para retirar.</strong> Es una sola vez: tu DUI o
                pasaporte y una selfie. Puedes seguir ganando mientras tanto.
              </>
            )}
          </span>
          <span className="inline-flex items-center gap-1 font-medium">
            {identityStatus === "PENDING" ? "Ver estado" : "Verificar ahora"}
            <ArrowRight className="size-4" aria-hidden="true" />
          </span>
        </Link>
      )}

      {stats.lifetimeEarnedCents === 0 && (
        <div className="border-border bg-card flex flex-col gap-3 rounded-2xl border p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p>
            <strong>Aún no tienes ganancias.</strong> Sube un clip a una campaña activa y mira cómo
            entra el dinero.
          </p>
          <Button asChild variant="outline">
            <Link href="/clipero/campanas">Ver campañas</Link>
          </Button>
        </div>
      )}

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <div className="border-success/40 bg-card rounded-2xl border p-4">
          <dt className="text-muted-foreground flex items-center gap-1.5 text-xs">
            <Wallet className="size-3.5" aria-hidden="true" /> Disponible
          </dt>
          <dd className="font-heading text-2xl font-semibold tabular-nums">
            {formatUSD(wallet.availableCents)}
          </dd>
          <p className="text-muted-foreground mt-1 text-xs">
            Mínimo de retiro {formatUSD(env.MIN_PAYOUT_CENTS)}
          </p>
        </div>
        <div className="border-border bg-card rounded-2xl border p-4">
          <dt className="text-muted-foreground flex items-center gap-1.5 text-xs">
            <Clock className="size-3.5" aria-hidden="true" /> Reteniendo
          </dt>
          <dd className="font-heading text-2xl font-semibold tabular-nums">
            {formatUSD(wallet.holdingCents)}
          </dd>
          <p className="text-muted-foreground mt-1 text-xs">
            {nextRelease
              ? `Próxima liberación: ${formatDate(nextRelease.releaseAt)}`
              : "En período de retención"}
          </p>
        </div>
        <div className="border-border bg-card rounded-2xl border p-4">
          <dt className="text-muted-foreground text-xs">Retirado</dt>
          <dd className="font-heading text-2xl font-semibold tabular-nums">
            {formatUSD(stats.paidOutCents)}
          </dd>
          <p className="text-muted-foreground mt-1 text-xs">
            {wallet.pendingCents > 0 ? `${formatUSD(wallet.pendingCents)} en proceso` : "Histórico"}
          </p>
        </div>
        <div className="border-border bg-card rounded-2xl border p-4">
          <dt className="text-muted-foreground text-xs">Ganado de por vida</dt>
          <dd className="font-heading text-2xl font-semibold tabular-nums">
            {formatUSD(stats.lifetimeEarnedCents)}
          </dd>
          <p className="text-muted-foreground mt-1 text-xs">Neto para ti, en total</p>
        </div>
        <div className="border-border bg-card rounded-2xl border p-4">
          <dt className="text-muted-foreground text-xs">Últimos 30 días</dt>
          <dd className="font-heading text-2xl font-semibold tabular-nums">
            {formatUSD(stats.monthEarnedCents)}
          </dd>
          <p className="text-muted-foreground mt-1 text-xs">Neto acreditado</p>
        </div>
        <div className="border-border bg-card rounded-2xl border p-4">
          <dt className="text-muted-foreground text-xs">Vistas pagadas</dt>
          <dd className="font-heading text-2xl font-semibold tabular-nums">
            {formatNumber(stats.paidViews)}
          </dd>
          <p className="text-muted-foreground mt-1 text-xs">
            De {formatNumber(paidClips)} {paidClips === 1 ? "clip" : "clips"}
          </p>
        </div>
      </dl>

      <div className="grid gap-6 lg:grid-cols-2">
        <section
          className="border-border bg-card rounded-2xl border p-5"
          aria-labelledby="evo-title"
        >
          <h2 id="evo-title" className="mb-4 font-semibold">
            Evolución de tus ingresos{" "}
            <span className="text-muted-foreground text-sm font-normal">· 30 días</span>
          </h2>
          <DailyBarChart
            data={daily.map((d) => ({ day: d.day, value: d.views }))}
            format={formatUSD}
            label="Ganancias netas"
            emptyText="Aún no hay ingresos que mostrar."
          />
        </section>
        <section
          className="border-border bg-card rounded-2xl border p-5"
          aria-labelledby="src-title"
        >
          <h2 id="src-title" className="font-semibold">
            De dónde vienen tus ingresos
          </h2>
          <p className="text-muted-foreground mb-4 text-sm">
            Desglose por campaña de lo que has ganado.
          </p>
          {byCampaign.length === 0 ? (
            <p className="border-border text-muted-foreground rounded-xl border border-dashed p-6 text-center text-sm">
              Cuando se verifiquen las vistas de tus clips verás aquí cuánto te dejó cada campaña.
            </p>
          ) : (
            <ul className="divide-border divide-y text-sm">
              {byCampaign.map((c) => (
                <li key={c.campaignId} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{c.title}</p>
                    <p className="text-muted-foreground text-xs">
                      {formatNumber(c.views)} vistas · {c.clips} {c.clips === 1 ? "clip" : "clips"}
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums">{formatUSD(c.cents)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section
        className="border-border bg-card scroll-mt-24 rounded-2xl border p-5"
        aria-labelledby="withdraw-title"
        id="retirar"
      >
        <h2 id="withdraw-title" className="mb-3 text-lg font-semibold">
          Retirar
        </h2>
        <PayoutRequestForm
          availableLabel={formatUSD(wallet.availableCents)}
          minLabel={formatUSD(env.MIN_PAYOUT_CENTS)}
          disabledReason={disabledReason}
        />
      </section>

      <section
        className="border-border bg-card scroll-mt-24 rounded-2xl border p-5"
        aria-labelledby="method-title"
        id="metodo"
      >
        <h2 id="method-title" className="mb-1 text-lg font-semibold">
          Datos de pago
        </h2>
        {details && (
          <p className="text-muted-foreground mb-4 text-sm">
            Actual: <span className="text-foreground">{maskPayoutDetails(details)}</span>. Puedes
            reemplazarlos abajo.
          </p>
        )}
        <PayoutMethodForm current={details?.method ?? null} />
      </section>

      <section
        className="border-border bg-card rounded-2xl border p-5"
        aria-labelledby="history-title"
      >
        <h2 id="history-title" className="mb-3 text-lg font-semibold">
          Historial
        </h2>
        {earnings.length === 0 && payouts.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Aún no hay movimientos. Cuando un clip aprobado sume vistas verificadas verás aquí tus
            ganancias.
          </p>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-medium">Ganancias</h3>
              <ul className="divide-border divide-y text-sm">
                {earnings.map((e) => (
                  <li key={e.id} className="flex items-start justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate">{e.submission.campaign.title}</p>
                      <p className="text-muted-foreground text-xs">
                        {formatNumber(e.verifiedViews)} vistas · {formatDateTime(e.createdAt)} ·{" "}
                        {EARNING_LABELS[e.status]}
                        {e.status === "HOLDING" && ` hasta ${formatDate(e.releaseAt)}`}
                      </p>
                    </div>
                    <span
                      className={
                        e.status === "VOIDED"
                          ? "text-muted-foreground tabular-nums line-through"
                          : "font-medium tabular-nums"
                      }
                    >
                      {formatUSD(e.clipperCents)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-2 text-sm font-medium">Retiros</h3>
              {payouts.length === 0 ? (
                <p className="text-muted-foreground text-sm">Sin retiros todavía.</p>
              ) : (
                <ul className="divide-border divide-y text-sm">
                  {payouts.map((p) => (
                    <li key={p.id} className="flex items-start justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p>{PAYOUT_STATUS_LABELS[p.status]}</p>
                        <p className="text-muted-foreground text-xs">
                          {formatDateTime(p.createdAt)}
                          {p.reference && ` · Ref. ${p.reference}`}
                        </p>
                        {p.rejectionReason && (
                          <p className="text-destructive text-xs">{p.rejectionReason}</p>
                        )}
                      </div>
                      <span className="font-medium tabular-nums">{formatUSD(p.amountCents)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
