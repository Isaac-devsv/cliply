import type { Metadata } from "next";
import Link from "next/link";
import { Megaphone } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { publicCampaignView } from "@/lib/campaigns/confidential";
import { db } from "@/lib/db";
import { betaMode } from "@/lib/env";
import { formatDate } from "@/lib/dates";
import { applyBps, formatUSD } from "@/lib/money";
import { VERTICAL_LABELS } from "@/lib/validation/auth";

export const metadata: Metadata = { title: "Campañas activas" };
export const dynamic = "force-dynamic";

export default async function CampanasPublicasPage() {
  // Solo datos públicos: nunca presupuesto ni saldo del escrow.
  const campaigns = await db.campaign.findMany({
    where: { status: "ACTIVE" },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      title: true,
      objective: true,
      vertical: true,
      cpmCents: true,
      clipperShareBps: true,
      minFollowers: true,
      endsAt: true,
      confidential: true,
      publicTitle: true,
      publicBrief: true,
    },
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-bold sm:text-4xl">Campañas activas</h1>
      <p className="text-muted-foreground mt-2 max-w-2xl">
        Estas campañas están buscando cliperos ahora mismo.{" "}
        {betaMode
          ? "Solicita acceso a la beta para ver el brief completo y enviar tus clips."
          : "Crea tu cuenta para ver el brief completo y enviar tus clips."}
      </p>

      {campaigns.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            icon={Megaphone}
            title="Todavía no hay campañas activas"
            description="Las primeras campañas aparecerán aquí muy pronto. Crea tu cuenta para enterarte primero."
            action={
              <Button asChild className="h-11 px-5">
                <Link href="/beta">{betaMode ? "Prueba la beta" : "Crear cuenta"}</Link>
              </Button>
            }
          />
        </div>
      ) : (
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {campaigns.map((c) => {
            const view = publicCampaignView(c);
            return (
              <li key={c.id} className="border-border bg-card flex flex-col rounded-2xl border p-5">
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary">
                    {c.confidential ? "Confidencial" : VERTICAL_LABELS[c.vertical]}
                  </Badge>
                </div>
                <h2 className="mt-3 text-lg font-semibold">{view.title}</h2>
                <p className="text-muted-foreground mt-1 line-clamp-2 text-sm">{view.summary}</p>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-muted-foreground">Ganas por mil vistas</dt>
                    <dd className="font-semibold tabular-nums">
                      {formatUSD(applyBps(c.cpmCents, c.clipperShareBps))}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Termina</dt>
                    <dd className="font-semibold">{formatDate(c.endsAt)}</dd>
                  </div>
                </dl>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
