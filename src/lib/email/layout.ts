/**
 * Plantilla de correo con la identidad de Cliply: tinta, lima de neón, Inter Tight y
 * serif itálica para la palabra de acento. Solo modo oscuro (igual que la plataforma).
 * HTML de tablas con estilos en línea para que funcione en Gmail, Outlook y Apple Mail.
 */

import { EMAIL_HERO_CID, EMAIL_LOGO_CID } from "./assets";

const INK = "#0A0D14";
const INK_2 = "#141A29";
const LIME = "#BDF043";
const LIME_FG = "#121F0B";
const TEXT = "#F4F4F1";
const MUTED = "#A1A5AB";
const BORDER = "#232838";

const SANS = "'Inter Tight','Segoe UI',Helvetica,Arial,sans-serif";
const SERIF = "'Instrument Serif',Georgia,'Times New Roman',serif";
const MONO = "'Geist Mono',Consolas,'Courier New',monospace";

export const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

export type BrandEmail = {
  /** Origen del sitio (para las imágenes y el pie), p. ej. https://cliply.sv */
  appUrl: string;
  /** Texto de vista previa que muestran las bandejas de entrada. */
  preheader: string;
  /** Etiqueta pequeña en mayúsculas sobre el título. */
  eyebrow: string;
  /** Título; la parte `accent` va en serif itálica lima. Texto plano (se escapa). */
  title: { before: string; accent: string; after?: string };
  /** Párrafos en HTML ya escapado. */
  paragraphs: string[];
  cta: { label: string; url: string };
  /** Lista opcional de pasos (HTML ya escapado). */
  steps?: string[];
  /** Nota final en gris, HTML ya escapado. */
  footnote?: string;
};

export function brandEmailHtml(e: BrandEmail): string {
  const origin = e.appUrl.replace(/\/$/, "");
  const t = e.title;
  const steps = e.steps?.length
    ? `<tr><td style="padding:8px 40px 4px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${INK};border:1px solid ${BORDER};border-radius:16px">
          ${e.steps
            .map(
              (
                s,
                i,
              ) => `<tr><td style="padding:${i === 0 ? 18 : 10}px 20px ${i === e.steps!.length - 1 ? 18 : 10}px 20px;font-family:${SANS};font-size:15px;line-height:22px;color:${TEXT}">
              <span style="display:inline-block;min-width:30px;font-family:${MONO};font-size:12px;letter-spacing:1.5px;color:${LIME}">0${i + 1}</span>${s}</td></tr>`,
            )
            .join("")}
        </table></td></tr>`
    : "";

  return `<!doctype html>
<html lang="es" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${escapeHtml(e.preheader)}</title>
<link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;600&family=Instrument+Serif:ital@1&family=Geist+Mono&display=swap" rel="stylesheet">
<style>
  :root{color-scheme:dark;supported-color-schemes:dark}
  body{margin:0;padding:0;background:${INK}}
  a{color:${LIME}}
  @media (max-width:600px){.px{padding-left:24px!important;padding-right:24px!important}.h1{font-size:34px!important;line-height:38px!important}}
</style>
</head>
<body style="margin:0;padding:0;background:${INK};color:${TEXT}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${INK}">${escapeHtml(e.preheader)}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${INK}">
<tr><td align="center" style="padding:32px 12px 40px">
  <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px">

    <!-- Logo -->
    <tr><td style="padding:0 8px 20px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="vertical-align:middle"><img src="cid:${EMAIL_LOGO_CID}" width="32" height="32" alt="" style="display:block;border:0"></td>
        <td style="vertical-align:middle;padding-left:10px;font-family:${SANS};font-size:24px;font-weight:600;letter-spacing:-1px;color:${TEXT}">cliply</td>
      </tr></table>
    </td></tr>

    <!-- Tarjeta -->
    <tr><td style="background:${INK_2};border:1px solid ${BORDER};border-radius:24px;overflow:hidden">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td style="border-radius:24px 24px 0 0;overflow:hidden;line-height:0">
          <img src="cid:${EMAIL_HERO_CID}" width="560" alt="Cliply" style="display:block;width:100%;height:auto;border:0;border-radius:24px 24px 0 0">
        </td></tr>
        <tr><td class="px" style="padding:8px 40px 0">
          <p style="margin:0 0 14px;font-family:${MONO};font-size:12px;letter-spacing:2.4px;text-transform:uppercase;color:${LIME}">&#9679;&nbsp; ${escapeHtml(e.eyebrow)}</p>
          <h1 class="h1" style="margin:0 0 20px;font-family:${SANS};font-size:40px;line-height:44px;font-weight:600;letter-spacing:-1.6px;color:${TEXT}">${escapeHtml(t.before)} <span style="font-family:${SERIF};font-style:italic;font-weight:400;letter-spacing:-0.5px;color:${LIME}">${escapeHtml(t.accent)}</span>${t.after ? escapeHtml(t.after) : ""}</h1>
          ${e.paragraphs.map((p) => `<p style="margin:0 0 16px;font-family:${SANS};font-size:16px;line-height:25px;color:${TEXT}">${p}</p>`).join("")}
        </td></tr>
        ${steps}
        <tr><td class="px" style="padding:20px 40px 8px">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:999px;background:${LIME};box-shadow:0 0 28px rgba(189,240,67,.45)">
            <a href="${escapeHtml(e.cta.url)}" style="display:inline-block;padding:15px 30px;font-family:${SANS};font-size:16px;font-weight:600;letter-spacing:-0.2px;color:${LIME_FG};text-decoration:none;border-radius:999px">${escapeHtml(e.cta.label)} &rarr;</a>
          </td></tr></table>
        </td></tr>
        <tr><td class="px" style="padding:20px 40px 36px">
          <p style="margin:0;font-family:${SANS};font-size:13px;line-height:20px;color:${MUTED}">¿El botón no funciona? Copia este enlace en tu navegador:<br><a href="${escapeHtml(e.cta.url)}" style="color:${LIME};word-break:break-all">${escapeHtml(e.cta.url)}</a></p>
          ${e.footnote ? `<p style="margin:14px 0 0;font-family:${SANS};font-size:13px;line-height:20px;color:${MUTED}">${e.footnote}</p>` : ""}
        </td></tr>
      </table>
    </td></tr>

    <!-- Pie -->
    <tr><td style="padding:28px 8px 0;text-align:center">
      <p style="margin:0 0 8px;font-family:${SANS};font-size:15px;color:${TEXT}">Paga solo por <span style="font-family:${SERIF};font-style:italic;color:${LIME}">vistas verificadas.</span></p>
      <p style="margin:0;font-family:${MONO};font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:${MUTED}">Clipping en TikTok &middot; Hecho en El Salvador</p>
      <p style="margin:14px 0 0;font-family:${SANS};font-size:12px;line-height:18px;color:#6B7079">Recibes este correo por tu cuenta en Cliply. <a href="${origin}" style="color:${MUTED}">${escapeHtml(origin.replace(/^https?:\/\//, ""))}</a></p>
    </td></tr>

  </table>
</td></tr>
</table>
</body>
</html>`;
}
