import "server-only";
import { createTransport } from "nodemailer";
import type { Role } from "@prisma/client";
import { env } from "@/lib/env";

const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

/** Correo de bienvenida al ser admitido en la beta. */
export function accessApprovedEmail(name: string, role: Role, appUrl: string) {
  const roleText = role === "ADVERTISER" ? "anunciante" : "clipero";
  const url = `${appUrl.replace(/\/$/, "")}/ingresar`;
  const subject = "¡Ya tienes acceso a la beta de Cliply!";
  const text = `Hola ${name}:\n\nTe admitimos en la beta de Cliply como ${roleText}.\nEntra con tu correo aquí: ${url}\n\nGracias por ayudarnos a probar Cliply.\n`;
  const html = `<!doctype html>
<html lang="es"><body style="font-family:system-ui,sans-serif;background:#f6f6f4;padding:32px">
  <table role="presentation" style="max-width:480px;margin:auto;background:#fff;border-radius:12px;padding:32px">
    <tr><td>
      <p style="font-size:20px;font-weight:700;margin:0 0 16px">Cliply</p>
      <p style="margin:0 0 8px;color:#333">Hola ${escape(name)}:</p>
      <p style="margin:0 0 24px;color:#333">Te admitimos en la beta de Cliply como <strong>${roleText}</strong>. Entra con tu correo: te enviaremos un enlace, sin contraseñas.</p>
      <a href="${url}" style="display:inline-block;background:#18181b;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600">Entrar a Cliply</a>
    </td></tr>
  </table>
</body></html>`;
  return { subject, text, html };
}

/** Envío de mejor esfuerzo: si el SMTP falla, el admin igual contacta a la persona. */
export async function sendAccessApproved(to: string, name: string, role: Role): Promise<boolean> {
  try {
    const { subject, text, html } = accessApprovedEmail(name, role, env.APP_URL);
    await createTransport(env.EMAIL_SERVER).sendMail({
      to,
      from: env.EMAIL_FROM,
      subject,
      text,
      html,
    });
    return true;
  } catch (e) {
    console.error("[access.notify]", (e as { code?: string }).code ?? "SEND_FAILED");
    return false;
  }
}
