import type { Metadata } from "next";
import { Megaphone } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Panel de anunciante" };

export default async function AnunciantePage() {
  const user = await requireRole("ADVERTISER");
  const profile = await db.advertiserProfile.findUnique({ where: { userId: user.id } });
  return (
    <>
      <PageHeader
        title={`Hola, ${user.name?.split(" ")[0] ?? "anunciante"}`}
        description={profile ? `Panel de ${profile.companyName}` : "Tu panel de anunciante"}
      />
      <EmptyState
        icon={Megaphone}
        title="Aún no tienes campañas"
        description="Pronto podrás crear tu primera campaña con un brief generado por IA, fondearla por transferencia y pagar solo por vistas verificadas."
      />
    </>
  );
}
