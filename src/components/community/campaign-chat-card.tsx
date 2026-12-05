"use client";

import { useTransition } from "react";
import Link from "next/link";
import { MessagesSquare } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setCampaignChatRequestAction } from "@/server/actions/community";

type Props = {
  campaignId: string;
  requested: boolean;
  channel: { slug: string; archivedAt: Date | null } | null;
};

/** Advertiser card: open the campaign chat, or ask Cliply's team to create one. */
export function CampaignChatCard({ campaignId, requested, channel }: Props) {
  const [pending, startTransition] = useTransition();

  function toggle() {
    startTransition(async () => {
      const res = await setCampaignChatRequestAction(campaignId, !requested);
      if (res.ok) toast.success(res.message ?? "Listo");
      else toast.error(res.message ?? "No se pudo guardar");
    });
  }

  return (
    <section
      className="border-border bg-card flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center"
      aria-labelledby="campaign-chat-title"
    >
      <span className="bg-primary/15 text-primary grid size-11 shrink-0 place-items-center rounded-xl">
        <MessagesSquare className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <h2 id="campaign-chat-title" className="font-semibold">
          Chat de campaña
        </h2>
        <p className="text-muted-foreground text-sm">
          {channel
            ? channel.archivedAt
              ? "El chat de esta campaña está archivado: puedes leerlo, pero ya no admite mensajes."
              : "Habla con los cliperos de tu campaña en la comunidad de Cliply."
            : requested
              ? "Solicitud enviada al equipo de Cliply. Cuando el chat esté listo, aparecerá aquí el botón para abrirlo."
              : "Un espacio en la comunidad para resolver dudas de tus cliperos. Lo crea y modera el equipo de Cliply."}
        </p>
      </div>
      {channel ? (
        <Button asChild>
          <Link href={`/anunciante/comunidad/${channel.slug}`}>Abrir chat</Link>
        </Button>
      ) : (
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            className="accent-primary size-4"
            checked={requested}
            disabled={pending}
            onChange={toggle}
          />
          Solicitar chat de campaña para la comunidad
        </label>
      )}
    </section>
  );
}
