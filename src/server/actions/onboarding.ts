"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Role } from "@prisma/client";
import { audit } from "@/lib/audit";
import { assertUser } from "@/lib/auth/guards";
import { ACTIVE_ROLE_COOKIE, ROLE_HOME } from "@/lib/auth/roles";
import { db } from "@/lib/db";
import { onboardingSchema } from "@/lib/validation/auth";
import type { ActionState } from "./types";

export async function completeOnboardingAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await assertUser();

  const parsed = onboardingSchema.safeParse({
    name: formData.get("name"),
    // Solo validamos los roles nuevos: los existentes ya tienen su perfil.
    roles: formData.getAll("roles").filter((r) => !user.roles.includes(r as Role)),
    companyName: formData.get("companyName") || undefined,
    vertical: formData.get("vertical") || undefined,
    taxId: formData.get("taxId") || undefined,
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }
  const input = parsed.data;

  // Unimos con los roles existentes: el onboarding solo agrega, nunca quita (ni toca ADMIN).
  const roles = Array.from(new Set<Role>([...user.roles, ...input.roles]));
  const newRoles = input.roles;

  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { name: input.name, roles, onboardedAt: user.onboardedAt ?? new Date() },
    });
    if (input.roles.includes("ADVERTISER") && input.companyName && input.vertical) {
      await tx.advertiserProfile.upsert({
        where: { userId: user.id },
        update: {
          companyName: input.companyName,
          vertical: input.vertical,
          taxId: input.taxId ?? null,
        },
        create: {
          userId: user.id,
          companyName: input.companyName,
          vertical: input.vertical,
          taxId: input.taxId ?? null,
        },
      });
    }
    if (input.roles.includes("CLIPPER")) {
      await tx.clipperProfile.upsert({
        where: { userId: user.id },
        update: {},
        create: { userId: user.id },
      });
    }
  });

  await audit({
    actorId: user.id,
    action: "user.onboarding",
    entity: "User",
    entityId: user.id,
    data: { addedRoles: newRoles },
  });

  // El rol activo pasa a ser el primero recién agregado (o el primero elegido).
  const active = newRoles[0]!;
  const store = await cookies();
  store.set(ACTIVE_ROLE_COOKIE, active, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  redirect(ROLE_HOME[active]);
}
