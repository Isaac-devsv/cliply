import type { Metadata } from "next";
import { Wallet } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth/guards";
import { decrypt } from "@/lib/crypto";
import { formatDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatUSD } from "@/lib/money";
import {
  PAYOUT_METHOD_LABELS,
  PAYOUT_STATUS_LABELS,
  payoutDetailsSchema,
} from "@/lib/payouts/schema";
import { PayoutReview } from "./payout-review";

export const metadata: Metadata = { title: "Retiros" };
export const dynamic = "force-dynamic";

function details(enc: string | null) {
  if (!enc) return null;
  try {
    const r = payoutDetailsSchema.safeParse(JSON.parse(decrypt(enc)));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

export default async function RetirosPage() {
  await requireRole("ADMIN");
  const [open, done] = await Promise.all([
    db.payout.findMany({
      where: { status: { in: ["REQUESTED", "PROCESSING"] } },
      orderBy: { createdAt: "asc" },
      include: {
        clipper: {
          select: {
            name: true,
            email: true,
            clipperProfile: { select: { payoutDetailsEnc: true } },
          },
        },
      },
    }),
    db.payout.findMany({
      where: { status: { in: ["PAID", "REJECTED"] } },
      orderBy: { processedAt: "desc" },
      take: 20,
      include: { clipper: { select: { email: true } } },
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Retiros"
        description="Envía el pago por fuera (banco o billetera) y luego márcalo como pagado con la referencia. Rechazar devuelve el saldo al disponible del clipero."
      />
      <h2 className="mb-3 text-lg font-semibold">Pendientes ({open.length})</h2>
      {open.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="Sin retiros pendientes"
          description="Las solicitudes de los cliperos aparecerán aquí."
        />
      ) : (
        <ul className="space-y-4">
          {open.map((p) => {
            const d = details(p.clipper.clipperProfile?.payoutDetailsEnc ?? null);
            return (
              <li key={p.id} className="border-border bg-card rounded-2xl border p-5">
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_minmax(0,22rem)]">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="bg-warning/20 rounded-full px-2.5 py-0.5 font-medium">
                        {PAYOUT_STATUS_LABELS[p.status]}
                      </span>
                      <span className="text-muted-foreground">
                        Solicitado {formatDateTime(p.createdAt)}
                      </span>
                    </div>
                    <p className="font-heading text-3xl font-bold tabular-nums">
                      {formatUSD(p.amountCents)}
                    </p>
                    <p className="text-sm">
                      {p.clipper.name ?? "Clipero"} · {p.clipper.email}
                    </p>
                    {d ? (
                      <dl className="bg-muted/60 grid gap-2 rounded-xl p-3 text-sm sm:grid-cols-2">
                        <div>
                          <dt className="text-muted-foreground text-xs">Método</dt>
                          <dd>{PAYOUT_METHOD_LABELS[d.method]}</dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground text-xs">Titular</dt>
                          <dd>{d.accountHolder}</dd>
                        </div>
                        {d.method === "BANK_TRANSFER" ? (
                          <>
                            <div>
                              <dt className="text-muted-foreground text-xs">Banco</dt>
                              <dd>
                                {d.bankName} · {d.accountType === "AHORRO" ? "Ahorro" : "Corriente"}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-muted-foreground text-xs">Cuenta</dt>
                              <dd className="font-mono">{d.accountNumber}</dd>
                            </div>
                          </>
                        ) : (
                          <>
                            <div>
                              <dt className="text-muted-foreground text-xs">Billetera</dt>
                              <dd>{d.provider}</dd>
                            </div>
                            <div>
                              <dt className="text-muted-foreground text-xs">Celular</dt>
                              <dd className="font-mono">+503 {d.phone}</dd>
                            </div>
                          </>
                        )}
                      </dl>
                    ) : (
                      <p className="text-destructive text-sm">
                        No se pudieron leer los datos de pago.
                      </p>
                    )}
                  </div>
                  <PayoutReview
                    payoutId={p.id}
                    amount={formatUSD(p.amountCents)}
                    requested={p.status === "REQUESTED"}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {done.length > 0 && (
        <>
          <h2 className="mt-8 mb-3 text-lg font-semibold">Procesados recientemente</h2>
          <ul className="border-border bg-card divide-border divide-y rounded-2xl border text-sm">
            {done.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
              >
                <span>{p.clipper.email}</span>
                <span className="text-muted-foreground text-xs">
                  {PAYOUT_STATUS_LABELS[p.status]}
                  {p.reference && ` · Ref. ${p.reference}`} ·{" "}
                  {p.processedAt ? formatDateTime(p.processedAt) : ""}
                </span>
                <span className="font-medium tabular-nums">{formatUSD(p.amountCents)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
