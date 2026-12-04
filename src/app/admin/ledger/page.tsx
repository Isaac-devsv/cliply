import type { Metadata } from "next";
import type { LedgerAccountType, LedgerTxType } from "@prisma/client";
import { BookOpen, CircleCheck, CircleX } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/guards";
import { formatDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { getTrialBalance } from "@/lib/ledger";
import { formatNumber, formatUSD } from "@/lib/money";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Ledger" };
export const dynamic = "force-dynamic";

const ACCOUNT_LABELS: Record<LedgerAccountType, { label: string; hint: string }> = {
  EXTERNAL: { label: "Externa", hint: "Dinero fuera de Cliply (negativo = dinero dentro)" },
  ADVERTISER_CASH: { label: "Caja de anunciantes", hint: "Saldo a favor de anunciantes" },
  CAMPAIGN_ESCROW: { label: "Escrow de campañas", hint: "Presupuesto en garantía" },
  CLIPPER_HOLDING: { label: "Cliperos: en retención", hint: "Ganancias en periodo antifraude" },
  CLIPPER_AVAILABLE: { label: "Cliperos: disponible", hint: "Listo para retirar" },
  PAYOUTS_PENDING: { label: "Retiros pendientes", hint: "Solicitados, aún sin pagar" },
  PLATFORM_REVENUE: { label: "Ingresos de Cliply", hint: "Comisiones" },
};

const TX_LABELS: Record<LedgerTxType, string> = {
  DEPOSIT: "Depósito",
  ESCROW_FUNDING: "Fondeo de escrow",
  EARNING: "Ganancia",
  RELEASE: "Liberación",
  VOID: "Anulación",
  PAYOUT_REQUEST: "Solicitud de retiro",
  PAYOUT_PAID: "Retiro pagado",
  PAYOUT_REJECTED: "Retiro rechazado",
  REFUND: "Reembolso",
  ADJUSTMENT: "Ajuste",
};

export default async function LedgerPage() {
  await requireRole("ADMIN");
  const [tb, recent] = await Promise.all([
    getTrialBalance(),
    db.ledgerTransaction.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { entries: { include: { account: true } } },
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Ledger"
        description="Libro de doble entrada. Los saldos se calculan siempre desde los asientos."
      />

      <Card
        className={cn(
          "mb-6 border-2",
          tb.balanced ? "border-success/40" : "border-destructive/60 bg-destructive/5",
        )}
      >
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            {tb.balanced ? (
              <CircleCheck className="text-success size-8 shrink-0" aria-hidden="true" />
            ) : (
              <CircleX className="text-destructive size-8 shrink-0" aria-hidden="true" />
            )}
            <div>
              <p className="font-heading text-lg font-semibold">
                {tb.balanced ? "El ledger cuadra" : "El ledger NO cuadra"}
              </p>
              <p className="text-muted-foreground text-sm">
                Suma de todas las cuentas: <strong>{formatUSD(tb.totalCents)}</strong>
                {!tb.balanced &&
                  ` · ${tb.unbalancedTransactionIds.length} transacciones descuadradas`}
              </p>
            </div>
          </div>
          <p className="text-muted-foreground text-sm tabular-nums">
            {formatNumber(tb.transactionCount)} transacciones · {formatNumber(tb.entryCount)}{" "}
            asientos
          </p>
        </CardContent>
      </Card>

      <h2 className="mb-3 text-lg font-semibold">Balance de comprobación</h2>
      <div className="mb-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(Object.keys(ACCOUNT_LABELS) as LedgerAccountType[]).map((type) => (
          <Card key={type} className="gap-1 py-4">
            <CardHeader className="px-4">
              <CardTitle className="text-sm font-medium">{ACCOUNT_LABELS[type].label}</CardTitle>
            </CardHeader>
            <CardContent className="px-4">
              <p
                className={cn(
                  "font-heading text-2xl font-bold tabular-nums",
                  tb.byType[type] < 0 && "text-muted-foreground",
                )}
              >
                {formatUSD(tb.byType[type])}
              </p>
              <p className="text-muted-foreground mt-1 text-xs">{ACCOUNT_LABELS[type].hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <h2 className="mb-3 text-lg font-semibold">Últimas transacciones</h2>
      {recent.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Sin movimientos todavía"
          description="Los depósitos, ganancias, liberaciones, retiros y reembolsos aparecerán aquí."
        />
      ) : (
        <ul className="space-y-3">
          {recent.map((t) => (
            <li key={t.id} className="border-border bg-card rounded-xl border p-4">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{TX_LABELS[t.type]}</Badge>
                <span className="text-muted-foreground text-xs">{formatDateTime(t.createdAt)}</span>
                <code className="text-muted-foreground ml-auto truncate text-xs">
                  {t.idempotencyKey}
                </code>
              </div>
              <table className="w-full text-sm">
                <caption className="sr-only">Asientos de la transacción {t.id}</caption>
                <tbody>
                  {t.entries
                    .slice()
                    .sort((a, b) => a.amountCents - b.amountCents)
                    .map((e) => (
                      <tr key={e.id} className="border-border/60 border-t first:border-t-0">
                        <td className="py-1.5 pr-2">
                          <span className="font-medium">
                            {ACCOUNT_LABELS[e.account.type].label}
                          </span>
                          {e.account.ownerId && (
                            <span className="text-muted-foreground ml-2 text-xs">
                              {e.account.ownerId}
                            </span>
                          )}
                        </td>
                        <td
                          className={cn(
                            "py-1.5 text-right font-mono tabular-nums",
                            e.amountCents < 0 ? "text-destructive" : "text-success",
                          )}
                        >
                          {e.amountCents > 0 ? "+" : ""}
                          {formatUSD(e.amountCents)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
