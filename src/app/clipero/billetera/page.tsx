import type { Metadata } from "next";
import { Clock, Wallet } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth/guards";
import { formatDate, formatDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { formatNumber, formatUSD } from "@/lib/money";
import { maskPayoutDetails, PAYOUT_STATUS_LABELS } from "@/lib/payouts/schema";
import { getPayoutDetails, getWallet } from "@/server/payouts/service";
import { PayoutMethodForm, PayoutRequestForm } from "./wallet-forms";

export const metadata: Metadata = { title: "Billetera" };
export const dynamic = "force-dynamic";

const EARNING_LABELS = {
  HOLDING: "Reteniendo",
  AVAILABLE: "Disponible",
  VOIDED: "Anulada",
} as const;

export default async function BilleteraPage() {
  const user = await requireRole("CLIPPER");
  const [wallet, details, earnings, payouts] = await Promise.all([
    getWallet(user.id),
    getPayoutDetails(user.id),
    db.earning.findMany({
      where: { clipperId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { submission: { select: { campaign: { select: { title: true } } } } },
    }),
    db.payout.findMany({ where: { clipperId: user.id }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  const openPayout = payouts.find((p) => p.status === "REQUESTED" || p.status === "PROCESSING");
  const nextRelease = earnings
    .filter((e) => e.status === "HOLDING")
    .sort((a, b) => a.releaseAt.getTime() - b.releaseAt.getTime())[0];

  let disabledReason: string | null = null;
  if (!details) disabledReason = "Agrega tus datos de pago para poder retirar.";
  else if (openPayout)
    disabledReason = `Tienes un retiro de ${formatUSD(openPayout.amountCents)} en proceso. Podrás pedir otro cuando se pague.`;
  else if (wallet.availableCents < env.MIN_PAYOUT_CENTS)
    disabledReason = `Podrás retirar cuando tengas al menos ${formatUSD(env.MIN_PAYOUT_CENTS)} disponibles.`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Billetera"
        description={`Tus ganancias quedan retenidas ${env.HOLD_DAYS} días para verificar que las vistas son reales; después pasan a disponible.`}
      />

      <dl className="grid gap-3 sm:grid-cols-3">
        <div className="border-border bg-card rounded-2xl border p-4">
          <dt className="text-muted-foreground flex items-center gap-1.5 text-xs">
            <Clock className="size-3.5" aria-hidden="true" /> Reteniendo
          </dt>
          <dd className="font-heading text-2xl font-semibold tabular-nums">
            {formatUSD(wallet.holdingCents)}
          </dd>
          {nextRelease && (
            <p className="text-muted-foreground mt-1 text-xs">
              Próxima liberación: {formatDate(nextRelease.releaseAt)}
            </p>
          )}
        </div>
        <div className="border-success/40 bg-card rounded-2xl border p-4">
          <dt className="text-muted-foreground flex items-center gap-1.5 text-xs">
            <Wallet className="size-3.5" aria-hidden="true" /> Disponible
          </dt>
          <dd className="font-heading text-2xl font-semibold tabular-nums">
            {formatUSD(wallet.availableCents)}
          </dd>
        </div>
        <div className="border-border bg-card rounded-2xl border p-4">
          <dt className="text-muted-foreground text-xs">Retiros en proceso</dt>
          <dd className="font-heading text-2xl font-semibold tabular-nums">
            {formatUSD(wallet.pendingCents)}
          </dd>
        </div>
      </dl>

      <section
        className="border-border bg-card rounded-2xl border p-5"
        aria-labelledby="withdraw-title"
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
        className="border-border bg-card rounded-2xl border p-5"
        aria-labelledby="method-title"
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
