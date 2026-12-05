import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Banknote, Flag, Inbox, ShieldCheck, Wallet } from "lucide-react";
import { DailyBarChart } from "@/components/charts/daily-bar-chart";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { accounts, getBalance } from "@/lib/ledger";
import { formatNumber, formatUSD } from "@/lib/money";
import { getDailyViews } from "@/server/stats/service";
import { DevTools } from "./dev-tools";

export const metadata: Metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await requireRole("ADMIN");
  const [
    users,
    advertisers,
    clippers,
    campaigns,
    pendingDeposits,
    pendingClips,
    openFlags,
    openPayouts,
    revenue,
    deposited,
    daily,
    pendingAccess,
  ] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { roles: { has: "ADVERTISER" } } }),
    db.user.count({ where: { roles: { has: "CLIPPER" } } }),
    db.campaign.count(),
    db.deposit.count({ where: { status: "PENDING" } }),
    db.submission.count({
      where: { status: { in: ["PENDING_REVIEW", "FLAGGED", "PENDING_AI"] } },
    }),
    db.fraudFlag.count({ where: { resolved: false } }),
    db.payout.count({ where: { status: { in: ["REQUESTED", "PROCESSING"] } } }),
    getBalance(accounts.platformRevenue()),
    db.deposit.aggregate({ where: { status: "CONFIRMED" }, _sum: { amountCents: true } }),
    getDailyViews({}, 14),
    db.accessRequest.count({ where: { status: "PENDING" } }),
  ]);
  const stats = [
    { label: "Usuarios", value: users },
    { label: "Anunciantes", value: advertisers },
    { label: "Cliperos", value: clippers },
    { label: "Campañas", value: campaigns },
  ];
  const money = [
    { label: "Depositado por anunciantes", value: formatUSD(deposited._sum.amountCents ?? 0) },
    { label: "Ingresos de la plataforma", value: formatUSD(revenue) },
  ];
  return (
    <>
      <PageHeader title="Administración" description="Resumen general de la plataforma." />
      {pendingAccess > 0 && (
        <Link
          href="/admin/solicitudes"
          className="border-warning/50 bg-warning/10 hover:bg-warning/20 mb-6 flex items-center gap-3 rounded-2xl border p-4 text-sm transition-colors"
        >
          <Inbox className="size-5 shrink-0" aria-hidden="true" />
          <span className="flex-1">
            <strong>{formatNumber(pendingAccess)}</strong>{" "}
            {pendingAccess === 1 ? "solicitud de acceso espera" : "solicitudes de acceso esperan"}{" "}
            revisión
          </span>
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      )}
      {pendingDeposits > 0 && (
        <Link
          href="/admin/depositos"
          className="border-warning/50 bg-warning/10 hover:bg-warning/20 mb-6 flex items-center gap-3 rounded-2xl border p-4 text-sm transition-colors"
        >
          <Banknote className="size-5 shrink-0" aria-hidden="true" />
          <span className="flex-1">
            <strong>{formatNumber(pendingDeposits)}</strong>{" "}
            {pendingDeposits === 1 ? "depósito espera" : "depósitos esperan"} confirmación
          </span>
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      )}
      {pendingClips > 0 && (
        <Link
          href="/admin/revision"
          className="border-warning/50 bg-warning/10 hover:bg-warning/20 mb-6 flex items-center gap-3 rounded-2xl border p-4 text-sm transition-colors"
        >
          <ShieldCheck className="size-5 shrink-0" aria-hidden="true" />
          <span className="flex-1">
            <strong>{formatNumber(pendingClips)}</strong>{" "}
            {pendingClips === 1 ? "clip espera" : "clips esperan"} revisión
          </span>
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      )}
      {openFlags > 0 && (
        <Link
          href="/admin/fraude"
          className="border-warning/50 bg-warning/10 hover:bg-warning/20 mb-6 flex items-center gap-3 rounded-2xl border p-4 text-sm transition-colors"
        >
          <Flag className="size-5 shrink-0" aria-hidden="true" />
          <span className="flex-1">
            <strong>{formatNumber(openFlags)}</strong>{" "}
            {openFlags === 1 ? "alerta de fraude abierta" : "alertas de fraude abiertas"}
          </span>
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      )}
      {openPayouts > 0 && (
        <Link
          href="/admin/retiros"
          className="border-warning/50 bg-warning/10 hover:bg-warning/20 mb-6 flex items-center gap-3 rounded-2xl border p-4 text-sm transition-colors"
        >
          <Wallet className="size-5 shrink-0" aria-hidden="true" />
          <span className="flex-1">
            <strong>{formatNumber(openPayouts)}</strong>{" "}
            {openPayouts === 1 ? "retiro espera" : "retiros esperan"} pago
          </span>
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardHeader className="pb-1">
              <CardTitle className="text-muted-foreground text-sm font-medium">{s.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-heading text-3xl font-bold tabular-nums">
                {formatNumber(s.value)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {money.map((m) => (
          <div key={m.label} className="border-border bg-card rounded-2xl border p-4">
            <p className="text-muted-foreground text-sm">{m.label}</p>
            <p className="font-heading mt-1 text-2xl font-bold tabular-nums">{m.value}</p>
          </div>
        ))}
      </div>
      <section
        className="border-border bg-card mt-6 rounded-2xl border p-5"
        aria-labelledby="views-title"
      >
        <h2 id="views-title" className="mb-4 font-semibold">
          Vistas verificadas por día{" "}
          <span className="text-muted-foreground text-sm font-normal">
            · toda la plataforma · 14 días
          </span>
        </h2>
        <DailyBarChart
          data={daily.map((d) => ({ day: d.day, value: d.views }))}
          format={formatNumber}
          label="Vistas verificadas"
        />
      </section>
      {env.NODE_ENV !== "production" && (
        <div className="mt-8">
          <DevTools />
        </div>
      )}
    </>
  );
}
