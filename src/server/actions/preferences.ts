"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { THEME_COOKIE } from "@/lib/theme";

const themeSchema = z.enum(["light", "dark"]);

/** Guarda el tema elegido. No requiere sesión: es una preferencia visual del navegador. */
export async function setThemeAction(input: unknown): Promise<void> {
  const theme = themeSchema.parse(input);
  const store = await cookies();
  store.set(THEME_COOKIE, theme, {
    httpOnly: false,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}
