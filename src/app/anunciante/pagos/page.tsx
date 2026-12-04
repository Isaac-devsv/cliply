import type { Metadata } from "next";
import Link from "next/link";
import { Banknote } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/guards";
import { DEPOSIT_STATUS_LABELS } from "@/lib/campaigns/status";
import { formatDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { accounts, getBalance } from "@/lib/ledger";
import { formatNumber, formatUSD } from "@/lib/money";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Pagos" };
export const dynamic = "force-dynamic";

export default async function PagosPage() {
  const user = await requireRole("ADVERTISER");
  const [deposits, cash, spent, confirmed] = await Promise.all([
    db.deposit.findMany({
      where: { advertiserId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { campaign: { select: { id: true, title: true } } },
    }),
    getBalance(accounts.advertiserCash(user.id)),
    db.earning.aggregate({
      where: { status: { not: "VOIDED" }, submission: { campaign: { advertiserId: user.id } } },
      _sum: { grossCents: true, verifiedViews: true },
    }),
    db.deposit.aggregate({
      where: { advertiserId: user.id, status: "CONFIRMED" },
      _sum: { amountCents: true },
    }),
  ]);

  const kpis = [
    {
      label: "Total depositado",
      value: formatUSD(confirmed._sum.amountCents ?? 0),
      hint: "Depósitos confirmados",
    },
    {
      label: "Invertido en vistas",
      value: formatUSD(spent._sum.grossCents ?? 0),
      hint: `${formatNumber(spent._sum.verifiedViews ?? 0)} vistas verificadas`,
    },
    { label: "Saldo a tu favor", value: formatUSD(cash), hint: "Reembolsos de campañas cerradas" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pagos"
        description="Tus depósitos, lo que se ha gastado en vistas verificadas y tu saldo a favor."
      />
      <dl className="grid gap-3 sm:grid-cols-3">
        {kpis.map((k) => (
          <div key={k.label} className="border-border bg-card rounded-2xl border p-4">
            <dt className="text-muted-foreground text-xs">{k.label}</dt>
            <dd className="font-heading text-2xl font-semibold tabular-nums">{k.value}</dd>
            <p className="text-muted-foreground mt-1 text-xs">{k.hint}</p>
          </div>
        ))}
      </dl>
      {cash > 0 && (
        <p className="border-border bg-card rounded-2xl border p-4 text-sm">
          Tienes {formatUSD(cash)} a tu favor. Para usarlo en una campaña nueva o pedir la
          devolución, escríbenos a soporte con tu código{" "}
          <span className="font-mono">{user.publicCode}</span>.
        </p>
      )}
      {deposits.length === 0 ? (
        <EmptyState
          icon={Banknote}
          title="Aún no has hecho depósitos"
          description="Crea una campaña y fondéala: el dinero queda en garantía y solo se gasta en vistas verificadas."
          action={
            <Button asChild>
              <Link href="/anunciante/campanas/nueva">Crear campaña</Link>
            </Button>
          }
        />
      ) : (
        <section
          className="border-border bg-card rounded-2xl border p-5"
          aria-labelledby="dep-title"
        >
          <h2 id="dep-title" className="mb-3 font-semibold">
            Historial de depósitos
          </h2>
          <ul className="divide-border divide-y text-sm">
            {deposits.map((d) => (
              <li key={d.id} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <Link
                    href={`/anunciante/campanas/${d.campaign.id}`}
                    className="block truncate font-medium hover:underline"
                  >
                    {d.campaign.title}
                  </Link>
                  <p className="text-muted-foreground text-xs">
                    {formatDateTime(d.createdAt)} ·{" "}
                    {d.provider === "MANUAL" ? "Transferencia" : "Tarjeta"}
                  </p>
                  {d.failureReason && <p className="text-destructive text-xs">{d.failureReason}</p>}
                </div>
                <div className="text-right">
                  <p className="font-semibold tabular-nums">{formatUSD(d.amountCents)}</p>
                  <p
                    className={cn(
                      "text-xs",
                      d.status === "CONFIRMED" && "text-success",
                      d.status === "FAILED" && "text-destructive",
                      d.status === "PENDING" && "text-muted-foreground",
                    )}
                  >
                    {DEPOSIT_STATUS_LABELS[d.status]}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
