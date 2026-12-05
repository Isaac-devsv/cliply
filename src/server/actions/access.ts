"use server";

import { after } from "next/server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { accessFormToObject, accessRequestSchema } from "@/lib/access/schema";
import { assertRole, getCurrentUser } from "@/lib/auth/guards";
import { ACTIVE_ROLE_COOKIE, ROLE_HOME } from "@/lib/auth/roles";
import { adminEmails, betaMode } from "@/lib/env";
import {
  approveAccessRequest,
  rejectAccessRequest,
  submitAccessRequest,
} from "@/server/access/service";
import { sendAccessApproved } from "@/server/access/notify";
import { limit } from "@/server/rate-limit";
import { clientIp } from "@/server/request";
import { toActionError } from "./errors";
import type { ActionState } from "./types";

export type AccessActionState = ActionState & {
  /** "pending": quedó en revisión; "already": ya tenía acceso con ese rol. */
  result?: "pending" | "already";
  email?: string;
};

/**
 * Registro (solicitud de acceso). Sin sesión: el correo lo escribe la persona (beta).
 * Con sesión: se usa siempre el correo de la cuenta (agregar un rol).
 */
export async function submitAccessRequestAction(
  _prev: AccessActionState,
  fd: FormData,
): Promise<AccessActionState> {
  let target: string | null = null;
  try {
    // Campo trampa: los bots lo llenan, las personas no lo ven.
    if (typeof fd.get("website") === "string" && String(fd.get("website")).length > 0) {
      return { ok: true, result: "pending" };
    }
    const user = await getCurrentUser();
    const raw = accessFormToObject(fd);
    if (user) raw.email = user.email;

    const ip = await clientIp();
    if (!(await limit(`access:ip:${ip}`, 10, 3_600_000))) {
      return { ok: false, message: "Demasiadas solicitudes. Intenta de nuevo en una hora." };
    }
    const parsed = accessRequestSchema().safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Revisa los campos marcados.",
        fieldErrors: z.flattenError(parsed.error).fieldErrors as Record<string, string[]>,
      };
    }
    if (!(await limit(`access:email:${parsed.data.email}`, 5, 3_600_000))) {
      return {
        ok: false,
        message: "Ya recibimos varias solicitudes de ese correo. Espera un rato.",
      };
    }

    const res = await submitAccessRequest(parsed.data, { betaMode, adminEmails });
    revalidatePath("/admin", "layout");
    if (res.status === "approved" && user) {
      const store = await cookies();
      store.set(ACTIVE_ROLE_COOKIE, res.request.role, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
      target = ROLE_HOME[res.request.role];
    } else if (res.status === "approved") {
      target = "/ingresar?registro=listo";
    } else {
      return {
        ok: true,
        result: res.status === "already" ? "already" : "pending",
        email: parsed.data.email,
      };
    }
  } catch (e) {
    return toActionError(e, "access.submit");
  }
  redirect(target);
}

const idSchema = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[a-z0-9]+$/i);

export async function approveAccessAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await assertRole("ADMIN");
    const requestId = idSchema.parse(fd.get("requestId"));
    const note = z
      .string()
      .max(500)
      .optional()
      .parse(fd.get("note") || undefined);
    const req = await approveAccessRequest(
      { requestId, adminId: admin.id, confirmSensitive: fd.get("confirmSensitive") === "on", note },
      { adminEmails },
    );
    after(() => sendAccessApproved(req.email, req.name, req.role));
    revalidatePath("/admin", "layout");
    return { ok: true, message: `Admitido: ${req.email}. Le enviamos un correo de bienvenida.` };
  } catch (e) {
    return toActionError(e, "access.approve");
  }
}

export async function rejectAccessAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await assertRole("ADMIN");
    const requestId = idSchema.parse(fd.get("requestId"));
    const note = z
      .string()
      .max(500)
      .parse(fd.get("note") ?? "");
    await rejectAccessRequest({ requestId, adminId: admin.id, note });
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Solicitud rechazada." };
  } catch (e) {
    return toActionError(e, "access.reject");
  }
}
