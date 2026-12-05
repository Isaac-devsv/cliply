import type { Metadata } from "next";
import { AlertTriangle, Banknote, FileText } from "lucide-react";
import { CampaignStatusBadge } from "@/components/campaigns/status-badge";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth/guards";
import { briefSchema } from "@/lib/campaigns/schema";
import { DEPOSIT_STATUS_LABELS, campaignReference } from "@/lib/campaigns/status";
import { formatDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatUSD } from "@/lib/money";
import { cn } from "@/lib/utils";
import { DepositReview } from "./deposit-review";

export const metadata: Metadata = { title: "Depósitos" };
export const dynamic = "force-dynamic";

export default async function DepositosPage() {
  await requireRole("ADMIN");
  const [pending, processed] = await Promise.all([
    db.deposit.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      include: {
        campaign: true,
        advertiser: { select: { email: true, name: true, advertiserProfile: true } },
      },
    }),
    db.deposit.findMany({
      where: { status: { not: "PENDING" } },
      orderBy: { confirmedAt: "desc" },
      take: 20,
      include: { campaign: { select: { title: true } }, confirmedBy: { select: { email: true } } },
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Depósitos"
        description="Verifica cada transferencia en el banco antes de confirmarla. Confirmar mueve el dinero al escrow y activa la campaña."
      />

      <h2 className="mb-3 text-lg font-semibold">Por revisar ({pending.length})</h2>
      {pending.length === 0 ? (
        <EmptyState
          icon={Banknote}
          title="No hay depósitos pendientes"
          description="Cuando un anunciante suba un comprobante aparecerá aquí."
        />
      ) : (
        <ul className="space-y-4">
          {pending.map((d) => {
            const brief = briefSchema.safeParse(d.campaign.aiBrief);
            return (
              <li key={d.id} className="border-border bg-card rounded-2xl border p-5">
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_minmax(0,22rem)]">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <CampaignStatusBadge status={d.campaign.status} />
                      {d.campaign.politicalContent && (
                        <span className="border-warning/60 bg-warning/15 rounded-md border px-2 py-0.5 text-xs font-semibold">
                          Campaña política
                        </span>
                      )}
                      {d.campaign.confidential && (
                        <span className="border-border rounded-md border px-2 py-0.5 text-xs">
                          Confidencial
                        </span>
                      )}
                      <span className="text-muted-foreground text-xs">
                        Enviado {formatDateTime(d.createdAt)}
                      </span>
                    </div>
                    <p className="font-heading text-3xl font-bold tabular-nums">
                      {formatUSD(d.amountCents)}
                    </p>
                    <dl className="grid gap-2 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="text-muted-foreground text-xs">Campaña</dt>
                        <dd className="font-medium">{d.campaign.title}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground text-xs">Concepto esperado</dt>
                        <dd className="font-mono">{campaignReference(d.campaignId)}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground text-xs">Anunciante</dt>
                        <dd>
                          {d.advertiser.advertiserProfile?.companyName ?? d.advertiser.name} ·{" "}
                          {d.advertiser.email}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground text-xs">Declaración</dt>
                        <dd>
                          {d.campaign.politicalContent
                            ? "Política (cuenta verificada) · revisa el material antes de confirmar"
                            : d.campaign.notPoliticalDeclaration
                              ? "No política · confirmada"
                              : "Falta"}
                        </dd>
                      </div>
                    </dl>
                    {brief.success && brief.data.politicalRisk && (
                      <p className="text-destructive flex items-center gap-2 text-sm">
                        <AlertTriangle className="size-4" aria-hidden="true" />
                        La IA marcó posible contenido político en el brief. Revisa la campaña antes
                        de confirmar.
                      </p>
                    )}
                    {d.proofUrl && (
                      <a
                        href={`/api/archivos/${d.proofUrl}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary inline-flex items-center gap-1.5 text-sm underline-offset-4 hover:underline"
                      >
                        <FileText className="size-4" aria-hidden="true" /> Ver comprobante
                        <span className="sr-only">(se abre en otra pestaña)</span>
                      </a>
                    )}
                  </div>
                  <DepositReview depositId={d.id} amount={formatUSD(d.amountCents)} />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <h2 className="mt-10 mb-3 text-lg font-semibold">Procesados recientemente</h2>
      {processed.length === 0 ? (
        <p className="text-muted-foreground text-sm">Todavía no hay depósitos procesados.</p>
      ) : (
        <div className="border-border overflow-x-auto rounded-2xl border">
          <table className="w-full text-sm">
            <caption className="sr-only">Depósitos procesados</caption>
            <thead className="bg-muted/50 text-muted-foreground text-left text-xs">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">
                  Fecha
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  Campaña
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  Estado
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  Referencia / motivo
                </th>
                <th scope="col" className="px-4 py-2 text-right font-medium">
                  Monto
                </th>
              </tr>
            </thead>
            <tbody>
              {processed.map((d) => (
                <tr key={d.id} className="border-border border-t">
                  <td className="px-4 py-2 whitespace-nowrap">
                    {d.confirmedAt ? formatDateTime(d.confirmedAt) : "—"}
                  </td>
                  <td className="px-4 py-2">{d.campaign.title}</td>
                  <td
                    className={cn(
                      "px-4 py-2",
                      d.status === "CONFIRMED" ? "text-success" : "text-destructive",
                    )}
                  >
                    {DEPOSIT_STATUS_LABELS[d.status]}
                  </td>
                  <td className="text-muted-foreground px-4 py-2">
                    {d.status === "CONFIRMED" ? d.providerRef : d.failureReason}
                    {d.confirmedBy && (
                      <span className="block text-xs">por {d.confirmedBy.email}</span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">{formatUSD(d.amountCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
