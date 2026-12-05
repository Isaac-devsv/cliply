import type { PrismaClient, TicketCategory, TicketStatus } from "@prisma/client";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { DomainError, NotFoundError } from "@/lib/errors";

export type SupportViewer = { id: string; isStaff: boolean };

/** Abre un ticket con su primer mensaje (y captura opcional, ya guardada). */
export async function createTicket(
  input: {
    userId: string;
    category: TicketCategory;
    subject: string;
    body: string;
    attachmentKey?: string | null;
  },
  client: PrismaClient = db,
) {
  const openCount = await client.supportTicket.count({
    where: { userId: input.userId, status: "OPEN" },
  });
  if (openCount >= 10) {
    throw new DomainError(
      "TOO_MANY_TICKETS",
      "Tienes 10 tickets abiertos. Espera respuesta o resuelve alguno antes de abrir otro.",
    );
  }
  return client.supportTicket.create({
    data: {
      userId: input.userId,
      category: input.category,
      subject: input.subject,
      messages: {
        create: {
          senderId: input.userId,
          fromStaff: false,
          body: input.body,
          attachmentKey: input.attachmentKey ?? null,
        },
      },
    },
  });
}

/** Lista de tickets: los del usuario, o todos para el equipo de Cliply. */
export async function listTickets(
  viewer: SupportViewer,
  status: TicketStatus,
  client: PrismaClient = db,
) {
  const tickets = await client.supportTicket.findMany({
    where: { status, ...(viewer.isStaff ? {} : { userId: viewer.id }) },
    orderBy: { updatedAt: "desc" },
    take: 200,
    include: {
      user: { select: { name: true, email: true, image: true, roles: true } },
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
      _count: { select: { messages: true } },
    },
  });
  return tickets.map((t) => {
    const last = t.messages[0] ?? null;
    const unread = last
      ? viewer.isStaff
        ? !last.fromStaff && (!t.staffLastReadAt || last.createdAt > t.staffLastReadAt)
        : last.fromStaff && last.createdAt > t.userLastReadAt
      : false;
    return {
      id: t.id,
      category: t.category,
      subject: t.subject,
      status: t.status,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
      resolvedAt: t.resolvedAt,
      messageCount: t._count.messages,
      lastFromStaff: last?.fromStaff ?? false,
      lastPreview: last ? last.body.slice(0, 140) : "",
      unread,
      user: viewer.isStaff ? t.user : null,
    };
  });
}

export async function countTickets(viewer: SupportViewer, client: PrismaClient = db) {
  const where = viewer.isStaff ? {} : { userId: viewer.id };
  const [open, resolved] = await Promise.all([
    client.supportTicket.count({ where: { ...where, status: "OPEN" } }),
    client.supportTicket.count({ where: { ...where, status: "RESOLVED" } }),
  ]);
  return { open, resolved };
}

async function loadTicket(ticketId: string, viewer: SupportViewer, client: PrismaClient) {
  const ticket = await client.supportTicket.findUnique({ where: { id: ticketId } });
  if (!ticket || (!viewer.isStaff && ticket.userId !== viewer.id)) {
    throw new NotFoundError("Ticket no encontrado");
  }
  return ticket;
}

/** Abre el hilo de un ticket y lo marca como leído para quien lo ve. */
export async function openTicket(
  ticketId: string,
  viewer: SupportViewer,
  client: PrismaClient = db,
) {
  await loadTicket(ticketId, viewer, client);
  const now = new Date();
  const ticket = await client.supportTicket.update({
    where: { id: ticketId },
    data: viewer.isStaff ? { staffLastReadAt: now } : { userLastReadAt: now },
    include: {
      user: { select: { id: true, name: true, email: true, image: true, roles: true } },
      messages: {
        orderBy: { createdAt: "asc" },
        include: { sender: { select: { name: true, image: true } } },
      },
    },
  });
  return ticket;
}

/** Responde en un ticket. Si el usuario escribe en un ticket resuelto, se reabre. */
export async function replyTicket(
  input: { ticketId: string; viewer: SupportViewer; body: string; attachmentKey?: string | null },
  client: PrismaClient = db,
) {
  const ticket = await loadTicket(input.ticketId, input.viewer, client);
  const fromStaff = input.viewer.isStaff && ticket.userId !== input.viewer.id;
  if (ticket.status === "RESOLVED" && fromStaff) {
    throw new DomainError("TICKET_RESOLVED", "Reabre el ticket antes de responder.");
  }
  const now = new Date();
  await client.$transaction([
    client.supportMessage.create({
      data: {
        ticketId: ticket.id,
        senderId: input.viewer.id,
        fromStaff,
        body: input.body,
        attachmentKey: input.attachmentKey ?? null,
        createdAt: now,
      },
    }),
    client.supportTicket.update({
      where: { id: ticket.id },
      data: {
        ...(fromStaff ? { staffLastReadAt: now } : { userLastReadAt: now }),
        ...(ticket.status === "RESOLVED" ? { status: "OPEN", resolvedAt: null } : {}),
      },
    }),
  ]);
  return { reopened: ticket.status === "RESOLVED" };
}

/** Marca un ticket como resuelto o lo reabre (dueño o equipo de Cliply). */
export async function setTicketStatus(
  input: { ticketId: string; viewer: SupportViewer; status: TicketStatus },
  client: PrismaClient = db,
) {
  const ticket = await loadTicket(input.ticketId, input.viewer, client);
  if (ticket.status === input.status) return ticket;
  const updated = await client.supportTicket.update({
    where: { id: ticket.id },
    data: {
      status: input.status,
      resolvedAt: input.status === "RESOLVED" ? new Date() : null,
    },
  });
  if (input.viewer.isStaff && ticket.userId !== input.viewer.id) {
    await audit(
      {
        actorId: input.viewer.id,
        action: input.status === "RESOLVED" ? "support.resolve" : "support.reopen",
        entity: "SupportTicket",
        entityId: ticket.id,
      },
      client,
    );
  }
  return updated;
}

/** Tickets con respuestas nuevas: del equipo (para el usuario) o del usuario (para el equipo). */
export async function unreadTicketCount(viewer: SupportViewer, client: PrismaClient = db) {
  if (viewer.isStaff) {
    const rows = await client.$queryRaw<{ n: bigint }[]>`
      SELECT COUNT(*)::bigint AS n FROM "SupportTicket" t
      WHERE t.status = 'OPEN' AND EXISTS (
        SELECT 1 FROM "SupportMessage" m
        WHERE m."ticketId" = t.id AND m."fromStaff" = false
          AND (t."staffLastReadAt" IS NULL OR m."createdAt" > t."staffLastReadAt")
      )`;
    return Number(rows[0]?.n ?? 0);
  }
  const rows = await client.$queryRaw<{ n: bigint }[]>`
    SELECT COUNT(*)::bigint AS n FROM "SupportTicket" t
    WHERE t."userId" = ${viewer.id} AND EXISTS (
      SELECT 1 FROM "SupportMessage" m
      WHERE m."ticketId" = t.id AND m."fromStaff" = true AND m."createdAt" > t."userLastReadAt"
    )`;
  return Number(rows[0]?.n ?? 0);
}
