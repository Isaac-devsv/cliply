import "server-only";
import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import Nodemailer from "next-auth/providers/nodemailer";
import type { Provider } from "next-auth/providers";
import { createTransport } from "nodemailer";
import { z } from "zod";
import { db } from "@/lib/db";
import { adminEmails, devLoginEnabled, env, googleEnabled } from "@/lib/env";
import { authConfig } from "./config";
import { magicLinkEmail } from "./email";

const providers: Provider[] = [
  Nodemailer({
    server: env.EMAIL_SERVER,
    from: env.EMAIL_FROM,
    async sendVerificationRequest({ identifier, url, provider }) {
      const transport = createTransport(provider.server);
      const { subject, text, html } = magicLinkEmail(url);
      await transport.sendMail({ to: identifier, from: provider.from, subject, text, html });
    },
  }),
];

if (googleEnabled) {
  providers.push(Google({ clientId: env.AUTH_GOOGLE_ID, clientSecret: env.AUTH_GOOGLE_SECRET }));
}

if (devLoginEnabled) {
  providers.push(
    Credentials({
      id: "dev-login",
      name: "Login de desarrollo",
      credentials: { email: { label: "Correo", type: "email" } },
      async authorize(raw) {
        const parsed = z.object({ email: z.email() }).safeParse(raw);
        if (!parsed.success) return null;
        const email = parsed.data.email.toLowerCase();
        const user = await db.user.upsert({
          where: { email },
          update: {},
          create: {
            email,
            emailVerified: new Date(),
            roles: adminEmails.includes(email) ? ["ADMIN"] : [],
          },
        });
        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(db),
  providers,
  events: {
    async createUser({ user }) {
      // Los correos listados en ADMIN_EMAILS reciben el rol ADMIN al registrarse.
      if (user.id && user.email && adminEmails.includes(user.email.toLowerCase())) {
        await db.user.update({ where: { id: user.id }, data: { roles: { push: "ADMIN" } } });
      }
    },
  },
});
