"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertRole } from "@/lib/auth/guards";
import { newTicketSchema, ticketReplySchema } from "@/lib/support/rules";
import { limit } from "@/server/rate-limit";
import { saveSupportFile } from "@/server/storage";
import { createTicket, replyTicket, setTicketStatus } from "@/server/support/service";
import { toActionError } from "./errors";
import type { ActionState } from "./types";

const roleSchema = z.enum(["CLIPPER", "ADVERTISER", "ADMIN"]);
const idSchema = z.string().regex(/^[a-z0-9]{10,40}$/i);
const BASE = { CLIPPER: "/clipero", ADVERTISER: "/anunciante", ADMIN: "/admin" } as const;

function attachment(fd: FormData): File | null {
  const file = fd.get("attachment");
  return file instanceof File && file.size > 0 ? file : null;
}

function revalidateSupport(ticketId?: string) {
  for (const b of Object.values(BASE)) {
    revalidatePath(`${b}/soporte`);
    if (ticketId) revalidatePath(`${b}/soporte/${ticketId}`);
    revalidatePath(b, "layout");
  }
}

export async function createTicketAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  let ticketId: string;
  let base: string;
  try {
    const role = roleSchema.exclude(["ADMIN"]).parse(fd.get("role"));
    const user = await assertRole(role);
    const parsed = newTicketSchema.safeParse({
      category: fd.get("category") || undefined,
      subject: fd.get("subject") ?? "",
      body: fd.get("body") ?? "",
    });
    if (!parsed.success) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const k = String(issue.path[0]);
        fieldErrors[k] ??= [issue.message];
      }
      return { ok: false, message: "Revisa los campos marcados.", fieldErrors };
    }
    if (!(await limit(`ticket:${user.id}`, 5, 60 * 60 * 1000))) {
      return { ok: false, message: "Abriste varios tickets seguidos. Intenta en un rato." };
    }
    const file = attachment(fd);
    const attachmentKey = file ? await saveSupportFile(file) : null;
    const ticket = await createTicket({ userId: user.id, ...parsed.data, attachmentKey });
    ticketId = ticket.id;
    base = BASE[role];
  } catch (e) {
    return toActionError(e, "createTicket");
  }
  revalidateSupport();
  redirect(`${base}/soporte/${ticketId}`);
}

export async function replyTicketAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const role = roleSchema.parse(fd.get("role"));
    const user = await assertRole(role);
    const ticketId = idSchema.parse(fd.get("ticketId"));
    const parsed = ticketReplySchema.safeParse({ body: fd.get("body") ?? "" });
    if (!parsed.success) {
      return { ok: false, fieldErrors: { body: [parsed.error.issues[0]?.message ?? "Inválido"] } };
    }
    if (!(await limit(`ticket-reply:${user.id}`, 30, 10 * 60 * 1000))) {
      return { ok: false, message: "Vas muy rápido. Espera un momento." };
    }
    const file = attachment(fd);
    const attachmentKey = file ? await saveSupportFile(file) : null;
    const res = await replyTicket({
      ticketId,
      viewer: { id: user.id, isStaff: role === "ADMIN" },
      body: parsed.data.body,
      attachmentKey,
    });
    revalidateSupport(ticketId);
    return { ok: true, message: res.reopened ? "Ticket reabierto" : undefined };
  } catch (e) {
    return toActionError(e, "replyTicket");
  }
}

export async function setTicketStatusAction(
  role: "CLIPPER" | "ADVERTISER" | "ADMIN",
  ticketId: string,
  status: "OPEN" | "RESOLVED",
): Promise<ActionState> {
  try {
    const r = roleSchema.parse(role);
    const user = await assertRole(r);
    await setTicketStatus({
      ticketId: idSchema.parse(ticketId),
      viewer: { id: user.id, isStaff: r === "ADMIN" },
      status: z.enum(["OPEN", "RESOLVED"]).parse(status),
    });
    revalidateSupport(ticketId);
    return { ok: true, message: status === "RESOLVED" ? "Ticket resuelto" : "Ticket reabierto" };
  } catch (e) {
    return toActionError(e, "setTicketStatus");
  }
}
