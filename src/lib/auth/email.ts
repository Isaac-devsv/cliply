import { emailAttachments } from "@/lib/email/assets";
import { brandEmailHtml } from "@/lib/email/layout";

/** Correo del magic link, en español, con la identidad de Cliply. */
export function magicLinkEmail(url: string) {
  const subject = "Tu enlace para entrar a Cliply";
  const text = `Hola:\n\nUsa este enlace para entrar a Cliply:\n${url}\n\nVence en 24 horas y funciona una sola vez. Si no lo pediste, ignora este correo: nadie puede entrar sin él.\n\n— Cliply · Paga solo por vistas verificadas\n`;
  const html = brandEmailHtml({
    appUrl: new URL(url).origin,
    preheader: "Tu enlace para entrar a Cliply. Vence en 24 horas.",
    eyebrow: "Acceso a tu cuenta",
    title: { before: "Tu enlace para", accent: "entrar." },
    paragraphs: ["Haz clic en el botón y entras directo a tu cuenta. Sin contraseñas."],
    cta: { label: "Entrar a Cliply", url },
    footnote:
      "El enlace vence en 24 horas y funciona una sola vez. Si no lo pediste, ignora este correo: nadie puede entrar sin él.",
  });
  return { subject, text, html, attachments: emailAttachments() };
}
