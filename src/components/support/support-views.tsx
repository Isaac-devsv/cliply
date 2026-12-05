/* eslint-disable @next/next/no-img-element -- capturas privadas servidas por /api/archivos */
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CircleCheck, Paperclip } from "lucide-react";
import type { TicketStatus } from "@prisma/client";
import { UserAvatar } from "@/components/user-avatar";
import { PillTabs } from "@/components/ui/pill-tabs";
import { formatDateTime } from "@/lib/dates";
import { NotFoundError } from "@/lib/errors";
import { TICKET_CATEGORY_LABELS, TICKET_STATUS_LABELS } from "@/lib/support/rules";
import { cn } from "@/lib/utils";
import { countTickets, listTickets, openTicket } from "@/server/support/service";
import { NewTicketForm } from "./new-ticket-form";
import { TicketReply } from "./ticket-reply";

type Role = "CLIPPER" | "ADVERTISER" | "ADMIN";
const BASE: Record<Role, string> = {
  CLIPPER: "/clipero",
  ADVERTISER: "/anunciante",
  ADMIN: "/admin",
};
const ROLE_LABEL = { CLIPPER: "Clipero", ADVERTISER: "Anunciante", ADMIN: "Admin" } as const;

function StatusPill({ status }: { status: TicketStatus }) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-[11px] font-semibold",
        status === "OPEN" ? "bg-brand/15 text-brand" : "bg-muted text-muted-foreground",
      )}
    >
      {TICKET_STATUS_LABELS[status]}
    </span>
  );
}

/** Lista de tickets (Abiertos / Resueltos) + formulario para abrir uno nuevo. */
export async function SupportListView({
  role,
  userId,
  tab,
}: {
  role: Role;
  userId: string;
  tab?: string;
}) {
  const isStaff = role === "ADMIN";
  const status: TicketStatus = tab === "resueltos" ? "RESOLVED" : "OPEN";
  const viewer = { id: userId, isStaff };
  const [tickets, counts] = await Promise.all([listTickets(viewer, status), countTickets(viewer)]);
  const base = `${BASE[role]}/soporte`;

  const list = (
    <section className="flex flex-col gap-4" aria-labelledby="tickets-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="tickets-title" className="text-lg font-semibold">
          {isStaff ? "Tickets" : "Mis tickets"}
        </h2>
        <PillTabs
          label="Estado de los tickets"
          active={status === "OPEN" ? "abiertos" : "resueltos"}
          tabs={[
            { key: "abiertos", label: "Abiertos", href: base, count: counts.open },
            {
              key: "resueltos",
              label: "Resueltos",
              href: `${base}?estado=resueltos`,
              count: counts.resolved,
            },
          ]}
        />
      </div>
      {tickets.length === 0 ? (
        <div className="border-border flex flex-col items-center gap-3 rounded-2xl border border-dashed px-6 py-12 text-center">
          <span className="bg-primary/15 text-primary grid size-12 place-items-center rounded-full">
            <CircleCheck className="size-6" aria-hidden />
          </span>
          <p className="font-medium">
            {status === "OPEN"
              ? isStaff
                ? "No hay tickets abiertos"
                : "No tienes tickets abiertos"
              : "Todavía no hay tickets resueltos"}
          </p>
          {status === "OPEN" && !isStaff && (
            <p className="text-muted-foreground max-w-sm text-sm">
              Si algo no funciona o tienes una duda, abre un ticket y el equipo de Cliply te
              responderá aquí.
            </p>
          )}
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {tickets.map((t) => (
            <li key={t.id}>
              <Link
                href={`${base}/${t.id}`}
                className="border-border bg-card hover:border-primary/50 flex items-start gap-3 rounded-2xl border p-4 transition-colors"
              >
                {t.user && (
                  <UserAvatar
                    image={t.user.image}
                    name={t.user.name ?? t.user.email}
                    className="size-9 rounded-xl text-xs"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="bg-muted rounded-full px-2 py-0.5 text-[11px] font-medium">
                      {TICKET_CATEGORY_LABELS[t.category]}
                    </span>
                    <span className={cn("truncate font-medium", t.unread && "font-semibold")}>
                      {t.subject}
                    </span>
                    {t.unread && (
                      <span className="bg-brand size-2 rounded-full" aria-label="Respuesta nueva" />
                    )}
                  </div>
                  <p className="text-muted-foreground mt-1 line-clamp-1 text-sm">
                    {t.lastFromStaff ? "Equipo Cliply: " : ""}
                    {t.lastPreview}
                  </p>
                  <p className="text-muted-foreground/80 mt-1 text-xs">
                    {t.user && (
                      <>
                        {t.user.name ?? t.user.email} ·{" "}
                        {t.user.roles.map((r) => ROLE_LABEL[r]).join(", ")} ·{" "}
                      </>
                    )}
                    #{t.id.slice(-6).toUpperCase()} · {formatDateTime(t.updatedAt)} ·{" "}
                    {t.messageCount} {t.messageCount === 1 ? "mensaje" : "mensajes"}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Soporte</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          {isStaff
            ? "Tickets de cliperos y anunciantes. Responde, resuelve o reabre."
            : "¿Algo no va bien? Abre un ticket y te respondemos por aquí."}
        </p>
      </header>
      {isStaff ? (
        list
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
          <NewTicketForm role={role as "CLIPPER" | "ADVERTISER"} />
          {list}
        </div>
      )}
    </div>
  );
}

/** Hilo de un ticket con respuestas del usuario y del equipo de Cliply. */
export async function TicketDetailView({
  role,
  userId,
  ticketId,
}: {
  role: Role;
  userId: string;
  ticketId: string;
}) {
  const isStaff = role === "ADMIN";
  let ticket;
  try {
    ticket = await openTicket(ticketId, { id: userId, isStaff });
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
  const base = `${BASE[role]}/soporte`;
  const resolved = ticket.status === "RESOLVED";

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <Link
        href={resolved ? `${base}?estado=resueltos` : base}
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 self-start text-sm"
      >
        <ArrowLeft className="size-4" /> Soporte
      </Link>
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="bg-muted rounded-full px-2 py-0.5 text-xs font-medium">
            {TICKET_CATEGORY_LABELS[ticket.category]}
          </span>
          <StatusPill status={ticket.status} />
          <span className="text-muted-foreground text-xs">
            #{ticket.id.slice(-6).toUpperCase()} · abierto el {formatDateTime(ticket.createdAt)}
          </span>
        </div>
        <h1 className="text-xl font-semibold tracking-tight">{ticket.subject}</h1>
        {isStaff && (
          <p className="text-muted-foreground text-sm">
            {ticket.user.name ?? "Sin nombre"} · {ticket.user.email} ·{" "}
            {ticket.user.roles.map((r) => ROLE_LABEL[r]).join(", ")}
          </p>
        )}
      </header>

      <ol className="flex flex-col gap-4" aria-label="Mensajes del ticket">
        {ticket.messages.map((m) => {
          const mine = m.senderId === userId;
          return (
            <li key={m.id} className={cn("flex gap-3", mine && "flex-row-reverse")}>
              <UserAvatar
                image={m.fromStaff ? null : m.sender.image}
                name={m.sender.name ?? "?"}
                bot={m.fromStaff}
                className="size-9 shrink-0 rounded-xl text-xs"
              />
              <div className={cn("flex max-w-[85%] flex-col gap-1", mine && "items-end")}>
                <p className="text-muted-foreground text-xs">
                  <span className="text-foreground font-medium">
                    {m.fromStaff ? "Equipo Cliply" : (m.sender.name ?? "Usuario")}
                  </span>{" "}
                  · {formatDateTime(m.createdAt)}
                </p>
                <div
                  className={cn(
                    "rounded-2xl px-4 py-3 text-sm break-words whitespace-pre-wrap",
                    mine
                      ? "bg-primary/15"
                      : m.fromStaff
                        ? "bg-brand/10 ring-brand/30 ring-1"
                        : "bg-muted",
                  )}
                >
                  {m.body}
                </div>
                {m.attachmentKey && (
                  <a
                    href={`/api/archivos/${m.attachmentKey}`}
                    target="_blank"
                    rel="noreferrer"
                    className="group border-border block overflow-hidden rounded-xl border"
                  >
                    <img
                      src={`/api/archivos/${m.attachmentKey}`}
                      alt="Captura adjunta"
                      className="max-h-64 max-w-full object-contain transition-opacity group-hover:opacity-90"
                    />
                    <span className="text-muted-foreground flex items-center gap-1 px-2 py-1 text-xs">
                      <Paperclip className="size-3" /> Ver captura
                    </span>
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <TicketReply role={role} ticketId={ticket.id} resolved={resolved} />
    </div>
  );
}
