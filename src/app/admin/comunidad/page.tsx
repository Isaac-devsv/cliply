import type { Metadata } from "next";
import Link from "next/link";
import { Hash, MessageSquarePlus } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth/guards";
import { CAMPAIGN_STATUS_LABELS } from "@/lib/campaigns/status";
import { formatDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatNumber } from "@/lib/money";
import { pendingChatRequests } from "@/server/community/service";
import { ArchiveButton, CreateChannelForm } from "./community-admin";

export const metadata: Metadata = { title: "Comunidad" };
export const dynamic = "force-dynamic";

export default async function AdminComunidadPage() {
  await requireRole("ADMIN");
  const [requests, channels] = await Promise.all([
    pendingChatRequests(),
    db.channel.findMany({
      orderBy: [{ kind: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        kind: true,
        slug: true,
        name: true,
        archivedAt: true,
        readOnly: true,
        campaign: { select: { title: true, status: true } },
        _count: { select: { messages: true, members: true } },
      },
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Comunidad"
        description="Canales de los cliperos, el bot de anuncios de campaña y los chats de campaña que piden los anunciantes. Puedes entrar a cualquier canal para escribir o borrar mensajes."
      />

      <section aria-labelledby="req-title" className="mb-8">
        <h2 id="req-title" className="mb-3 text-lg font-semibold">
          Solicitudes de chat de campaña ({requests.length})
        </h2>
        {requests.length === 0 ? (
          <EmptyState
            icon={MessageSquarePlus}
            title="Sin solicitudes"
            description="Cuando un anunciante marque «Solicitar chat de campaña para la comunidad», aparecerá aquí."
          />
        ) : (
          <ul className="space-y-3">
            {requests.map((r) => (
              <li key={r.id} className="border-border bg-card space-y-3 rounded-2xl border p-4">
                <div className="text-sm">
                  <p className="font-semibold">{r.title}</p>
                  <p className="text-muted-foreground">
                    {r.advertiser.advertiserProfile?.companyName ?? r.advertiser.name ?? "Anunciante"}{" "}
                    · {CAMPAIGN_STATUS_LABELS[r.status]}
                    {r.confidential ? " · confidencial (solo cliperos admitidos)" : ""} · creada el{" "}
                    {formatDate(r.createdAt)}
                  </p>
                </div>
                <CreateChannelForm
                  campaignId={r.id}
                  defaultName={(r.confidential ? (r.publicTitle ?? r.title) : r.title).slice(0, 80)}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="ch-title">
        <h2 id="ch-title" className="mb-3 text-lg font-semibold">
          Canales
        </h2>
        <ul className="border-border bg-card divide-border divide-y rounded-2xl border">
          {channels.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <Hash className="text-muted-foreground size-4" aria-hidden="true" />
              <Link href={`/admin/comunidad/${c.slug}`} className="font-medium hover:underline">
                {c.name}
              </Link>
              <span className="text-muted-foreground">
                {c.kind === "CAMPAIGN"
                  ? `Campaña: ${c.campaign?.title ?? "—"}`
                  : c.readOnly
                    ? "Solo lectura (bot)"
                    : "Abierto a cliperos"}
                {" · "}
                {formatNumber(c._count.messages)} mensajes · {formatNumber(c._count.members)} miembros
                {c.archivedAt ? " · cerrado" : ""}
              </span>
              {c.kind === "CAMPAIGN" && (
                <span className="ml-auto">
                  <ArchiveButton channelId={c.id} archived={!!c.archivedAt} />
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
