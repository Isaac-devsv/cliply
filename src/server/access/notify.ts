import "server-only";
import { createTransport } from "nodemailer";
import type { Role } from "@prisma/client";
import { env } from "@/lib/env";
import { emailAttachments } from "@/lib/email/assets";
import { brandEmailHtml, escapeHtml as escape } from "@/lib/email/layout";

/** Primeros pasos según el rol (solo texto informativo del correo). */
const NEXT_STEPS: Record<"ADVERTISER" | "CLIPPER", string[]> = {
  ADVERTISER: [
    "Entra con tu correo: te enviamos un enlace, sin contraseñas.",
    "Crea tu campaña: sube tu material y genera el brief con IA.",
    "Define tu presupuesto: queda en garantía y solo se descuenta por vistas verificadas.",
  ],
  CLIPPER: [
    "Entra con tu correo: te enviamos un enlace, sin contraseñas.",
    "Conecta tu TikTok con el login oficial. Nunca te pedimos tu contraseña.",
    "Elige una campaña, publica tu clip y cobra por vistas verificadas.",
  ],
};

/** Correo de bienvenida al ser admitido en la beta. */
export function accessApprovedEmail(name: string, role: Role, appUrl: string) {
  const isAdvertiser = role === "ADVERTISER";
  const roleText = isAdvertiser ? "anunciante" : "clipero";
  const url = `${appUrl.replace(/\/$/, "")}/ingresar`;
  const steps = NEXT_STEPS[isAdvertiser ? "ADVERTISER" : "CLIPPER"];
  const subject = "¡Ya tienes acceso a la beta de Cliply!";
  const text = `Hola ${name}:\n\nTe admitimos en la beta de Cliply como ${roleText}.\n\nPrimeros pasos:\n${steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}\n\nEntra con tu correo aquí: ${url}\n\nGracias por ayudarnos a probar Cliply.\n\n— Cliply · Paga solo por vistas verificadas\n`;
  const html = brandEmailHtml({
    appUrl,
    preheader: `Te admitimos en la beta de Cliply como ${roleText}. Entra con tu correo.`,
    eyebrow: `Beta privada · ${roleText}`,
    title: { before: "Ya tienes acceso a la", accent: "beta." },
    paragraphs: [
      `Hola ${escape(name)}:`,
      `Te admitimos en la beta de Cliply como <strong style="color:#BDF043;font-weight:600">${roleText}</strong>. ${
        isAdvertiser
          ? "Ya puedes llevar tu contenido a cientos de cuentas de TikTok y pagar solo por vistas verificadas."
          : "Ya puedes cobrar por las vistas verificadas de tus clips en TikTok."
      }`,
    ],
    steps: steps.map(escape),
    cta: { label: "Entrar a Cliply", url },
    footnote: "Gracias por ayudarnos a probar Cliply.",
  });
  return { subject, text, html, attachments: emailAttachments() };
}

/** Envío de mejor esfuerzo: si el SMTP falla, el admin igual contacta a la persona. */
export async function sendAccessApproved(to: string, name: string, role: Role): Promise<boolean> {
  try {
    const { subject, text, html, attachments } = accessApprovedEmail(name, role, env.APP_URL);
    await createTransport(env.EMAIL_SERVER).sendMail({
      to,
      from: env.EMAIL_FROM,
      subject,
      text,
      html,
      attachments,
    });
    return true;
  } catch (e) {
    console.error("[access.notify]", (e as { code?: string }).code ?? "SEND_FAILED");
    return false;
  }
}
