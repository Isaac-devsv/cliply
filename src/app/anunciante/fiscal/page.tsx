import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { fiscalSummary } from "@/lib/advertiser/fiscal";
import { requireRole } from "@/lib/auth/guards";
import { formatDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { readFiscalInfo } from "@/server/advertiser/fiscal";
import { FiscalPanel } from "./fiscal-panel";

export const metadata: Metadata = { title: "Información fiscal" };
export const dynamic = "force-dynamic";

export default async function FiscalPage() {
  const user = await requireRole("ADVERTISER");
  const [info, profile] = await Promise.all([
    readFiscalInfo(user.id),
    db.advertiserProfile.findUnique({
      where: { userId: user.id },
      select: { fiscalCompletedAt: true },
    }),
  ]);
  const summary = info
    ? {
        ...fiscalSummary(info),
        typeLabel: info.personType === "NATURAL" ? "Persona natural" : "Empresa",
        updated: profile?.fiscalCompletedAt ? formatDate(profile.fiscalCompletedAt) : "",
      }
    : null;
  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Información fiscal"
        description="Los datos con los que firmas el contrato de servicios de cada campaña."
      />
      <p className="border-border bg-muted/40 mb-6 flex items-start gap-2 rounded-xl border p-3 text-sm">
        <ShieldCheck className="text-success mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>
          <strong>Es obligatoria para fondear campañas</strong> y es la que aparece en el contrato
          de servicios. No tienes que adjuntar nada. Se guarda <strong>cifrada</strong> y nunca la
          mostramos completa.
        </span>
      </p>
      <FiscalPanel summary={summary} email={user.email} />
    </div>
  );
}
