import type { Metadata } from "next";
import { Clapperboard } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Panel de clipero" };

export default async function CliperoPage() {
  const user = await requireRole("CLIPPER");
  return (
    <>
      <PageHeader
        title={`Hola, ${user.name?.split(" ")[0] ?? "clipero"}`}
        description="Crea clips, publícalos en tu TikTok y gana por cada mil vistas verificadas."
      />
      <EmptyState
        icon={Clapperboard}
        title="Conecta tu TikTok para empezar"
        description="Muy pronto podrás conectar tu cuenta de TikTok, explorar campañas y enviar tus clips desde aquí."
      />
    </>
  );
}
