"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertUser } from "@/lib/auth/guards";
import { ACTIVE_ROLE_COOKIE, ROLE_HOME, hasRole } from "@/lib/auth/roles";

const roleSchema = z.enum(["ADVERTISER", "CLIPPER", "ADMIN"]);

export async function switchRoleAction(input: unknown): Promise<void> {
  const role = roleSchema.parse(input);
  const user = await assertUser();
  if (!hasRole(user.roles, role)) throw new Error("No tienes ese rol");

  const store = await cookies();
  store.set(ACTIVE_ROLE_COOKIE, role, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  redirect(ROLE_HOME[role]);
}
