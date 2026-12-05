import type { Metadata } from "next";
import { Megaphone, Pin } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { AUDIENCE_LABELS } from "@/lib/announcements/schema";
import { requireRole } from "@/lib/auth/guards";
import { formatDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { AnnouncementForm, AnnouncementRowActions } from "./announcement-forms";

export const metadata: Metadata = { title: "Anuncios" };
export const dynamic = "force-dynamic";

export default async function AdminAnunciosPage() {
  await requireRole("ADMIN");
  const items = await db.announcement.findMany({
    orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
    take: 100,
  });
  return (
    <div className="space-y-6">
      <PageHeader
        title="Anuncios"
        description="Publica avisos para cliperos, anunciantes o todos. Se leen en su sección «Anuncios»."
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <section className="border-border bg-card h-fit rounded-2xl border p-5">
          <h2 className="mb-4 font-semibold">Nuevo anuncio</h2>
          <AnnouncementForm />
        </section>
        <section aria-labelledby="published-title">
          <h2 id="published-title" className="mb-3 font-semibold">
            Publicados
          </h2>
          {items.length === 0 ? (
            <EmptyState
              icon={Megaphone}
              title="Aún no hay anuncios"
              description="El primero que publiques aparecerá aquí."
            />
          ) : (
            <ul className="space-y-3">
              {items.map((a) => (
                <li key={a.id} className="border-border bg-card rounded-2xl border p-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {a.pinned && (
                      <span className="text-brand inline-flex items-center gap-1 font-semibold">
                        <Pin className="size-3" aria-hidden="true" /> Fijado
                      </span>
                    )}
                    <span className="bg-muted rounded-full px-2 py-0.5">
                      {AUDIENCE_LABELS[a.audience]}
                    </span>
                    <span className="text-muted-foreground">{formatDateTime(a.createdAt)}</span>
                  </div>
                  <p className="mt-2 font-semibold">{a.title}</p>
                  <p className="text-muted-foreground mt-1 line-clamp-3 text-sm whitespace-pre-line">
                    {a.body}
                  </p>
                  <AnnouncementRowActions id={a.id} pinned={a.pinned} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
