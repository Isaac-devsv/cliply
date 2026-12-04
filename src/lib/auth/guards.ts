import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role, User } from "@prisma/client";
import { db } from "@/lib/db";
import { auth } from "./index";
import { ACTIVE_ROLE_COOKIE, hasRole, resolveActiveRole } from "./roles";

export class AuthError extends Error {
  constructor(
    public readonly code: "UNAUTHENTICATED" | "FORBIDDEN",
    message = code === "UNAUTHENTICATED" ? "Debes iniciar sesión" : "No tienes permiso",
  ) {
    super(message);
  }
}

/** Usuario actual leído de la base de datos (roles siempre frescos). Cacheado por request. */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  return db.user.findUnique({ where: { id } });
});

export async function getActiveRole(user: Pick<User, "roles">): Promise<Role | null> {
  const store = await cookies();
  return resolveActiveRole(user.roles, store.get(ACTIVE_ROLE_COOKIE)?.value);
}

// ─── Para páginas y layouts (redirigen) ────────────────

export async function requireUser(callbackUrl?: string): Promise<User> {
  const user = await getCurrentUser();
  if (!user) {
    const qs = callbackUrl ? `?callbackUrl=${encodeURIComponent(callbackUrl)}` : "";
    redirect(`/ingresar${qs}`);
  }
  return user;
}

export async function requireRole(role: Role, callbackUrl?: string): Promise<User> {
  const user = await requireUser(callbackUrl);
  if (user.roles.length === 0) redirect("/onboarding");
  if (!hasRole(user.roles, role)) redirect("/sin-permiso");
  return user;
}

// ─── Para server actions y route handlers (lanzan) ─────

export async function assertUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("UNAUTHENTICATED");
  return user;
}

export async function assertRole(role: Role): Promise<User> {
  const user = await assertUser();
  if (!hasRole(user.roles, role)) throw new AuthError("FORBIDDEN");
  return user;
}
