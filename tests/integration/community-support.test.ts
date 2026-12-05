import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { campaignInputSchema } from "@/lib/campaigns/schema";
import { CHANNEL_IDS, NEWCOMER_GREETING } from "@/lib/community/rules";
import { addDays, todayLocalInput, toLocalDateInput } from "@/lib/dates";
import { db } from "@/lib/db";
import { DomainError, NotFoundError } from "@/lib/errors";
import { decideApplication, applyToCampaign } from "@/server/campaigns/applications";
import { createCampaign } from "@/server/campaigns/service";
import { sendPendingCampaignEmails, type SendFn } from "@/server/community/campaign-emails";
import {
  announceCampaign,
  createCampaignChannel,
  deleteChannelMessage,
  listChannels,
  openChannel,
  pendingChatRequests,
  postChannelMessage,
  setCampaignChatRequest,
  unreadCommunityCount,
} from "@/server/community/service";
import { confirmDeposit, createDeposit } from "@/server/deposits/service";
import {
  createTicket,
  listTickets,
  openTicket,
  replyTicket,
  setTicketStatus,
  unreadTicketCount,
} from "@/server/support/service";
import { createUser, resetAll } from "./helpers";

beforeEach(resetAll);
afterAll(() => db.$disconnect());

const values = (extra: Record<string, unknown> = {}) => ({
  title: "Lanzamiento del podcast",
  objective: "Más oyentes",
  description: "Clips cortos del episodio nuevo con los mejores momentos de la entrevista.",
  vertical: "PODCASTER",
  rules: "",
  sourceAssets: ["https://drive.google.com/abc"],
  hashtags: ["#podcast"],
  budgetCents: 50_000,
  cpmCents: 300,
  perClipCapCents: 10_000,
  minFollowers: 0,
  startDate: todayLocalInput(),
  endDate: toLocalDateInput(addDays(new Date(), 30)),
  notPoliticalDeclaration: true,
  aiBrief: null,
  ...extra,
});

async function pendingCampaign(extra: Record<string, unknown> = {}) {
  const adv = await createUser(["ADVERTISER"]);
  const c = await createCampaign(
    adv.id,
    campaignInputSchema("submit").parse(values(extra)),
    "submit",
  );
  return { adv, campaign: c };
}

async function activate(campaignId: string, advertiserId: string) {
  const admin = await createUser(["ADMIN"]);
  const dep = await createDeposit({ campaignId, advertiserId, proofUrl: null });
  return confirmDeposit({ depositId: dep.id, adminId: admin.id, providerRef: `REF-${campaignId}` });
}

describe("comunidad", () => {
  it("'Hola, soy nuevo' saluda y da la bienvenida solo la primera vez", async () => {
    const clipper = await createUser(["CLIPPER"]);
    const first = await openChannel("hola-soy-nuevo", clipper.id, "CLIPPER");
    const mine = first.messages.filter((m) => m.body === NEWCOMER_GREETING);
    expect(mine).toHaveLength(1);
    const bot = first.messages.filter((m) => m.body.startsWith("¡Bienvenid@!"));
    expect(bot).toHaveLength(1);
    await openChannel("hola-soy-nuevo", clipper.id, "CLIPPER");
    expect(await db.channelMessage.count({ where: { channelId: CHANNEL_IDS.NEWCOMERS } })).toBe(2);
  });

  it("los anuncios de campaña son de solo lectura para cliperos", async () => {
    const clipper = await createUser(["CLIPPER"]);
    const ch = await openChannel("anuncios-de-campana", clipper.id, "CLIPPER");
    expect(ch.canWrite).toBe(false);
    await expect(
      postChannelMessage({
        slug: "anuncios-de-campana",
        userId: clipper.id,
        role: "CLIPPER",
        body: "hola",
      }),
    ).rejects.toBeInstanceOf(DomainError);
    await postChannelMessage({
      slug: "chat-general",
      userId: clipper.id,
      role: "CLIPPER",
      body: "¡Hola a todos!",
    });
    expect(await db.channelMessage.count({ where: { channelId: CHANNEL_IDS.GENERAL } })).toBe(1);
  });

  it("los canales generales no son visibles para anunciantes", async () => {
    const adv = await createUser(["ADVERTISER"]);
    await expect(openChannel("chat-general", adv.id, "ADVERTISER")).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect((await listChannels(adv.id, "ADVERTISER")).length).toBe(0);
  });

  it("al activarse una campaña, el bot la anuncia una sola vez (también las confidenciales)", async () => {
    const { adv, campaign } = await pendingCampaign({
      confidential: true,
      publicTitle: "Anuncio sorpresa",
      publicBrief: "Clips de humor para un anuncio que aún es secreto.",
    });
    const res = await activate(campaign.id, adv.id);
    expect(res.activated).toBe(true);
    const posts = await db.channelMessage.findMany({
      where: { channelId: CHANNEL_IDS.CAMPAIGN_FEED },
    });
    expect(posts).toHaveLength(1);
    expect(posts[0]!.senderId).toBeNull();
    expect(posts[0]!.body).toContain("Anuncio sorpresa");
    expect(posts[0]!.body).not.toContain("Lanzamiento del podcast");
    await announceCampaign(campaign.id);
    expect(await db.channelMessage.count({ where: { channelId: CHANNEL_IDS.CAMPAIGN_FEED } })).toBe(
      1,
    );
  });

  it("los anuncios cuentan como no leídos hasta abrir el canal", async () => {
    const clipper = await createUser(["CLIPPER"]);
    await db.user.update({
      where: { id: clipper.id },
      data: { createdAt: new Date(Date.now() - 60_000) },
    });
    const { adv, campaign } = await pendingCampaign();
    await activate(campaign.id, adv.id);
    expect(await unreadCommunityCount(clipper.id, "CLIPPER")).toBe(1);
    await openChannel("anuncios-de-campana", clipper.id, "CLIPPER");
    expect(await unreadCommunityCount(clipper.id, "CLIPPER")).toBe(0);
  });

  it("el correo de campaña nueva sale una vez y respeta la preferencia", async () => {
    const yes = await createUser(["CLIPPER"]);
    const no = await createUser(["CLIPPER"]);
    await db.user.update({ where: { id: no.id }, data: { campaignEmails: false } });
    await createUser(["ADVERTISER"]);
    const { adv, campaign } = await pendingCampaign();
    await activate(campaign.id, adv.id);
    const to: string[] = [];
    const send: SendFn = async (m) => void to.push(m.to);
    await sendPendingCampaignEmails({ send, appUrl: "http://localhost:3000" });
    await sendPendingCampaignEmails({ send, appUrl: "http://localhost:3000" });
    expect(to).toEqual([yes.email]);
  });

  it("chat de campaña: el anunciante lo pide, el admin lo crea y solo entra su comunidad", async () => {
    const { adv, campaign } = await pendingCampaign({
      confidential: true,
      publicTitle: "Anuncio sorpresa",
      publicBrief: "Clips de humor para un anuncio que aún es secreto.",
    });
    await activate(campaign.id, adv.id);
    await setCampaignChatRequest({
      campaignId: campaign.id,
      advertiserId: adv.id,
      requested: true,
    });
    expect((await pendingChatRequests()).map((r) => r.id)).toEqual([campaign.id]);

    const admin = await createUser(["ADMIN"]);
    const ch = await createCampaignChannel({
      adminId: admin.id,
      campaignId: campaign.id,
      name: "Podcast VIP",
    });
    expect(await pendingChatRequests()).toHaveLength(0);

    const outsider = await createUser(["ADVERTISER"]);
    await expect(openChannel(ch.slug, outsider.id, "ADVERTISER")).rejects.toBeInstanceOf(
      NotFoundError,
    );
    const owner = await openChannel(ch.slug, adv.id, "ADVERTISER");
    expect(owner.canWrite).toBe(true);

    const clipper = await createUser(["CLIPPER"]);
    await expect(openChannel(ch.slug, clipper.id, "CLIPPER")).rejects.toBeInstanceOf(NotFoundError);
    const app = await applyToCampaign({
      campaignId: campaign.id,
      clipperId: clipper.id,
      message: "Me encanta",
    });
    await decideApplication({ applicationId: app.id, advertiserId: adv.id, decision: "APPROVED" });
    const seen = await openChannel(ch.slug, clipper.id, "CLIPPER");
    expect(seen.canWrite).toBe(true);
  });

  it("borrar mensajes: el autor sí, otro clipero no, el admin sí", async () => {
    const a = await createUser(["CLIPPER"]);
    const b = await createUser(["CLIPPER"]);
    const admin = await createUser(["ADMIN"]);
    const m1 = await postChannelMessage({
      slug: "chat-general",
      userId: a.id,
      role: "CLIPPER",
      body: "uno",
    });
    const m2 = await postChannelMessage({
      slug: "chat-general",
      userId: a.id,
      role: "CLIPPER",
      body: "dos",
    });
    await expect(
      deleteChannelMessage({ messageId: m1.id, userId: b.id, role: "CLIPPER" }),
    ).rejects.toThrow();
    await deleteChannelMessage({ messageId: m1.id, userId: a.id, role: "CLIPPER" });
    await deleteChannelMessage({ messageId: m2.id, userId: admin.id, role: "ADMIN" });
    expect(await db.channelMessage.count({ where: { deletedAt: null } })).toBe(0);
  });
});

describe("tickets de soporte", () => {
  it("abrir, responder, resolver y reabrir", async () => {
    const user = await createUser(["CLIPPER"]);
    const admin = await createUser(["ADMIN"]);
    const staff = { id: admin.id, isStaff: true };
    const me = { id: user.id, isStaff: false };

    const t = await createTicket({
      userId: user.id,
      category: "PAYMENTS",
      subject: "No veo mi retiro",
      body: "Solicité un retiro ayer y no aparece.",
    });
    expect(await unreadTicketCount(staff)).toBe(1);
    await openTicket(t.id, staff);
    expect(await unreadTicketCount(staff)).toBe(0);

    await replyTicket({ ticketId: t.id, viewer: staff, body: "Lo revisamos, ya aparece." });
    expect(await unreadTicketCount(me)).toBe(1);
    const thread = await openTicket(t.id, me);
    expect(thread.messages.map((m) => m.fromStaff)).toEqual([false, true]);
    expect(await unreadTicketCount(me)).toBe(0);

    await setTicketStatus({ ticketId: t.id, viewer: staff, status: "RESOLVED" });
    expect(await listTickets(me, "OPEN")).toHaveLength(0);
    expect(await listTickets(me, "RESOLVED")).toHaveLength(1);
    await expect(
      replyTicket({ ticketId: t.id, viewer: staff, body: "otra" }),
    ).rejects.toBeInstanceOf(DomainError);

    const res = await replyTicket({ ticketId: t.id, viewer: me, body: "Sigue sin aparecer." });
    expect(res.reopened).toBe(true);
    expect((await db.supportTicket.findUnique({ where: { id: t.id } }))!.status).toBe("OPEN");
  });

  it("nadie ve tickets ajenos", async () => {
    const a = await createUser(["CLIPPER"]);
    const b = await createUser(["ADVERTISER"]);
    const t = await createTicket({
      userId: a.id,
      category: "OTHER",
      subject: "Consulta",
      body: "Tengo una duda sobre mi cuenta.",
    });
    await expect(openTicket(t.id, { id: b.id, isStaff: false })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(await listTickets({ id: b.id, isStaff: false }, "OPEN")).toHaveLength(0);
  });
});
