/**
 * Envía a Mailpit una muestra de cada correo que manda Cliply, para revisarlos en
 * http://localhost:8025. Solo funciona con un SMTP local (nunca envía correos reales).
 *
 *   pnpm email:preview
 */
import { createTransport } from "nodemailer";
import { magicLinkEmail } from "@/lib/auth/email";
import { accessApprovedEmail } from "@/server/access/notify";

const server = process.env.EMAIL_SERVER ?? "";
const appUrl = process.env.APP_URL ?? "http://localhost:3000";
const from = process.env.EMAIL_FROM ?? "Cliply <no-responder@cliply.local>";

if (process.env.NODE_ENV === "production" || !/localhost|127\.0\.0\.1|mailpit/.test(server)) {
  console.error(
    "email:preview solo se usa con un SMTP local (Mailpit). EMAIL_SERVER actual no lo es.",
  );
  process.exit(1);
}

const samples = [
  {
    to: "vista-previa.clipero@prueba.local",
    ...accessApprovedEmail("Ana Martínez", "CLIPPER", appUrl),
  },
  {
    to: "vista-previa.anunciante@prueba.local",
    ...accessApprovedEmail("Café La Cumbre", "ADVERTISER", appUrl),
  },
  {
    to: "vista-previa.acceso@prueba.local",
    ...magicLinkEmail(
      `${appUrl.replace(/\/$/, "")}/api/auth/callback/nodemailer?token=vista-previa&email=vista-previa.acceso%40prueba.local`,
    ),
  },
];

async function main() {
  const transport = createTransport(server);
  for (const s of samples) {
    await transport.sendMail({
      from,
      to: s.to,
      subject: s.subject,
      text: s.text,
      html: s.html,
      attachments: s.attachments,
    });
    console.log(`enviado: ${s.subject} → ${s.to}`);
  }
  console.log("Revísalos en http://localhost:8025");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
