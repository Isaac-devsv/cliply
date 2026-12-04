import type { NextAuthConfig } from "next-auth";
import { requiredRoleForPath } from "./roles";

/**
 * Configuración compatible con Edge (sin Prisma). La usa el middleware solo para
 * saber si hay sesión. Los roles se verifican en el servidor (layouts y actions)
 * leyendo la base de datos, porque pueden cambiar después de emitir el JWT.
 */
export const authConfig = {
  pages: {
    signIn: "/ingresar",
    verifyRequest: "/ingresar/verificar",
    error: "/ingresar",
  },
  // Sesiones de 7 días; los roles se leen frescos de la base en cada request.
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60, updateAge: 24 * 60 * 60 },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const needsAuth =
        requiredRoleForPath(pathname) !== null ||
        pathname.startsWith("/onboarding") ||
        pathname.startsWith("/cuenta");
      if (!needsAuth) return true;
      return Boolean(auth?.user);
    },
    jwt({ token, user }) {
      if (user?.id) token.sub = user.id;
      return token;
    },
    session({ session, token }) {
      if (token.sub && session.user) session.user.id = token.sub;
      return session;
    },
  },
} satisfies NextAuthConfig;
