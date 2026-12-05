import type { Metadata } from "next";
import Link from "next/link";
import { UserCheck } from "lucide-react";
import { z } from "zod";
import { ApplicationList } from "@/components/campaigns/application-list";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth/guards";
import { cn } from "@/lib/utils";
import { listApplicationsForAdvertiser } from "@/server/campaigns/applications";

export const metadata: Metadata = { title: "Postulaciones" };
export const dynamic = "force-dynamic";

const TABS = [
  { value: "PENDING", label: "Por revisar" },
  { value: "APPROVED", label: "Admitidos" },
  { value: "REJECTED", label: "Rechazados" },
] as const;

export default async function PostulacionesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireRole("ADVERTISER");
  const raw = await searchParams;
  const estado = z.enum(["PENDING", "APPROVED", "REJECTED"]).catch("PENDING").parse(raw.estado);
  const items = await listApplicationsForAdvertiser(user.id, { status: estado });

  return (
    <>
      <PageHeader
        title="Postulaciones"
        description="Cliperos que quieren participar en tus campañas confidenciales. Tú decides a quién admites."
      />
      <nav aria-label="Estado" className="mb-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={`/anunciante/postulaciones?estado=${t.value}`}
            aria-current={estado === t.value ? "page" : undefined}
            className={cn(
              "rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
              estado === t.value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border hover:border-foreground/40",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {items.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title={estado === "PENDING" ? "No hay postulaciones por revisar" : "Nada por aquí"}
          description="Marca una campaña como confidencial al crearla: los cliperos se postulan y tú los admites."
        />
      ) : (
        <div className="border-border bg-card rounded-2xl border px-5">
          <ApplicationList items={items} showCampaign />
        </div>
      )}
    </>
  );
}
