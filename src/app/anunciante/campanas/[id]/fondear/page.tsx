import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Landmark } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/guards";
import { campaignReference } from "@/lib/campaigns/status";
import { db } from "@/lib/db";
import { formatUSD } from "@/lib/money";
import { getDefaultPaymentProvider } from "@/lib/payments";
import { getFundingStatus } from "@/server/campaigns/service";
import { DepositForm } from "./deposit-form";
import { IdentityNotice } from "@/components/advertiser/identity-notice";
import { isIdentityApproved } from "@/server/identity/service";

export const metadata: Metadata = { title: "Fondear campaña" };
export const dynamic = "force-dynamic";

export default async function FondearPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("ADVERTISER");
  const { id } = await params;
  const campaign = await db.campaign.findFirst({ where: { id, advertiserId: user.id } });
  if (!campaign) notFound();
  const [funding, verified] = await Promise.all([
    getFundingStatus(campaign),
    isIdentityApproved(user.id),
  ]);
  if (
    campaign.status !== "PENDING_FUNDING" ||
    funding.pendingDeposit ||
    funding.remainingCents <= 0
  ) {
    redirect(`/anunciante/campanas/${id}`);
  }

  const provider = getDefaultPaymentProvider();
  const intent = await provider.createIntent({
    campaignId: campaign.id,
    campaignReference: campaignReference(campaign.id),
    amountCents: funding.remainingCents,
  });

  return (
    <div className="mx-auto max-w-2xl">
      <Button asChild variant="ghost" className="mb-4 h-9 px-2">
        <Link href={`/anunciante/campanas/${id}`}>
          <ArrowLeft /> Volver a la campaña
        </Link>
      </Button>
      <PageHeader
        title="Fondear campaña"
        description={`${campaign.title} · el dinero queda en garantía (escrow) y solo se usa para pagar vistas verificadas.`}
      />

      {intent.kind === "bank_transfer" ? (
        <div className="space-y-6">
          <section className="border-border bg-card rounded-2xl border p-5" aria-labelledby="step1">
            <h2 id="step1" className="mb-4 flex items-center gap-2 text-lg font-semibold">
              <Landmark className="text-muted-foreground size-5" aria-hidden="true" />
              1. Transfiere el monto exacto
            </h2>
            <p className="font-heading text-3xl font-bold tabular-nums">
              {formatUSD(intent.amountCents)}
            </p>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground text-xs">Banco</dt>
                <dd>{intent.bankName}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">Titular</dt>
                <dd>{intent.accountHolder}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">Número de cuenta</dt>
                <dd className="font-mono">{intent.accountNumber}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">Tipo de cuenta</dt>
                <dd>{intent.accountType}</dd>
              </div>
            </dl>
            <div className="bg-brand/20 mt-4 rounded-xl p-4 text-sm">
              Escribe este código en el <strong>concepto</strong> de la transferencia:
              <p className="font-heading mt-1 text-2xl font-bold tracking-wider select-all">
                {intent.reference}
              </p>
            </div>
          </section>

          <section className="border-border bg-card rounded-2xl border p-5" aria-labelledby="step2">
            <h2 id="step2" className="mb-4 text-lg font-semibold">
              2. Sube el comprobante
            </h2>
            {verified ? (
              <DepositForm campaignId={campaign.id} />
            ) : (
              <IdentityNotice />
            )}
          </section>

          <p className="text-muted-foreground text-sm">
            El equipo de Cliply verifica la transferencia en el banco (normalmente en menos de un
            día hábil). Al confirmarla, la campaña se activa y los cliperos pueden empezar a enviar
            clips. Si la campaña cierra con saldo sin usar, te lo devolvemos.
          </p>
        </div>
      ) : (
        <Button asChild className="h-11">
          <a href={intent.url}>Pagar con {provider.label}</a>
        </Button>
      )}
    </div>
  );
}
