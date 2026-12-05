import "server-only";
import { createTransport } from "nodemailer";
import type { PrismaClient } from "@prisma/client";
import { publicCampaignView } from "@/lib/campaigns/confidential";
import { formatDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { emailAttachments } from "@/lib/email/assets";
import { brandEmailHtml, escapeHtml } from "@/lib/email/layout";
import { env } from "@/lib/env";
import { applyBps, formatUSD } from "@/lib/money";

type CampaignForEmail = {
  id: string;
  title: string;
  objective: string;
  confidential: boolean;
  publicTitle: string | null;
  publicBrief: string | null;
  cpmCents: number;
  clipperShareBps: number;
  perClipCapCents: number;
  endsAt: Date;
};

/** Correo "hay una campaña nueva". En confidenciales solo se muestra su cara pública. */
export function newCampaignEmail(c: CampaignForEmail, name: string | null, appUrl: string) {
  const origin = appUrl.replace(/\/$/, "");
  const view = publicCampaignView(c);
  const url = `${origin}/clipero/campanas/${c.id}`;
  const prefs = `${origin}/cuenta/privacidad#correos`;
  const cpm = formatUSD(applyBps(c.cpmCents, c.clipperShareBps));
  const cap = formatUSD(applyBps(c.perClipCapCents, c.clipperShareBps));
  const closes = formatDate(c.endsAt);
  const hi = name?.trim() ? `Hola ${name.trim().split(" ")[0]}:` : "Hola:";
  const subject = `Nueva campaña en Cliply: ${view.title}`;
  const lines = [
    `${cpm} por cada 1,000 vistas verificadas`,
    `Tope por clip: ${cap}`,
    `Cierra el ${closes}`,
  ];
  const text = `${hi}\n\nHay una campaña nueva en Cliply: ${view.title}.\n${view.summary}\n\n${lines.map((l) => `• ${l}`).join("\n")}\n${c.confidential ? "\nEs confidencial: postúlate para ver el brief completo.\n" : ""}\nVer campaña: ${url}\n\nRecibes este correo porque eres clipero en Cliply. Desactívalo aquí: ${prefs}\n`;
  const html = brandEmailHtml({
    appUrl,
    preheader: `${view.title} · ${cpm} por mil vistas verificadas`,
    eyebrow: c.confidential ? "Campaña nueva · confidencial" : "Campaña nueva",
    title: { before: "Hay una campaña", accent: "nueva." },
    paragraphs: [
      escapeHtml(hi),
      `<strong style="color:#F4F4F1">${escapeHtml(view.title)}</strong> — ${escapeHtml(view.summary)}`,
      ...(c.confidential
        ? ["Es una campaña confidencial: postúlate para ver el brief y el material."]
        : []),
    ],
    steps: lines.map(escapeHtml),
    cta: { label: c.confidential ? "Postularme" : "Ver campaña", url },
    footnote: `Recibes este correo porque eres clipero en Cliply. <a href="${prefs}" style="color:#A1A5AB">Dejar de recibir avisos de campañas</a>.`,
  });
  return { subject, text, html, prefs };
}

export type SendFn = (msg: {
  to: string;
  subject: string;
  text: string;
  html: string;
  headers: Record<string, string>;
}) => Promise<void>;

function smtpSender(): SendFn {
  const transport = createTransport(env.EMAIL_SERVER);
  const attachments = emailAttachments();
  return async (m) => {
    await transport.sendMail({ ...m, from: env.EMAIL_FROM, attachments });
  };
}

/**
 * Envía el aviso de las campañas ya anunciadas por el bot y aún no enviadas por correo.
 * Cada campaña se "toma" una sola vez (aunque corran dos procesos a la vez); los envíos
 * son de mejor esfuerzo y solo a cliperos que no desactivaron los avisos.
 */
export async function sendPendingCampaignEmails(
  opts: { send?: SendFn; batch?: number; appUrl?: string } = {},
  client: PrismaClient = db,
) {
  const send = opts.send ?? smtpSender();
  const batch = opts.batch ?? 200;
  const appUrl = opts.appUrl ?? env.APP_URL;
  const pending = await client.campaign.findMany({
    where: { announcedAt: { not: null }, announcementEmailedAt: null },
    orderBy: { announcedAt: "asc" },
    take: 5,
  });
  let sent = 0;
  let failed = 0;
  let campaigns = 0;
  for (const c of pending) {
    const claimed = await client.campaign.updateMany({
      where: { id: c.id, announcementEmailedAt: null },
      data: { announcementEmailedAt: new Date() },
    });
    if (claimed.count === 0) continue;
    campaigns += 1;
    let cursor: string | undefined;
    for (;;) {
      const users = await client.user.findMany({
        where: { roles: { has: "CLIPPER" }, campaignEmails: true },
        orderBy: { id: "asc" },
        take: batch,
        ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
        select: { id: true, email: true, name: true },
      });
      if (users.length === 0) break;
      for (const u of users) {
        const mail = newCampaignEmail(c, u.name, appUrl);
        try {
          await send({
            to: u.email,
            subject: mail.subject,
            text: mail.text,
            html: mail.html,
            headers: { "List-Unsubscribe": `<${mail.prefs}>` },
          });
          sent += 1;
        } catch (e) {
          failed += 1;
          console.error("[campaign-email]", (e as { code?: string }).code ?? "SEND_FAILED");
        }
      }
      cursor = users[users.length - 1]!.id;
      if (users.length < batch) break;
    }
  }
  return { campaigns, sent, failed };
}
