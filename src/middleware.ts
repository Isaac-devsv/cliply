import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth/config";

// El middleware solo exige sesión en rutas privadas; los roles se validan en el servidor.
export const { auth: middleware } = NextAuth(authConfig);

export const config = {
  matcher: [
    "/anunciante/:path*",
    "/clipero/:path*",
    "/admin/:path*",
    "/onboarding/:path*",
    "/cuenta/:path*",
  ],
};
