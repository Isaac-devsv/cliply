import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { campaignInputSchema } from "@/lib/campaigns/schema";
import { addDays, todayLocalInput, toLocalDateInput } from "@/lib/dates";
import { db } from "@/lib/db";
import { DomainError, NotFoundError } from "@/lib/errors";
import { applyToCampaign, decideApplication } from "@/server/campaigns/applications";
import { createCampaign } from "@/server/campaigns/service";
import {
  getConversation,
  listConversations,
  markConversationRead,
  sendMessage,
  startConversation,
  unreadMessagesCount,
} from "@/server/messages/service";
import { createUser, resetAll } from "./helpers";

beforeEach(resetAll);
afterAll(() => db.$disconnect());

const values = (extra: Record<string, unknown> = {}) => ({
  title: "Lanzamiento secreto",
  objective: "Dar a conocer el producto",
  description: "Clips cortos mostrando el producto nuevo en situaciones de la vida diaria.",
  vertical: "BRAND",
  rules: "",
  sourceAssets: ["https://drive.google.com/abc"],
  hashtags: ["#cliply"],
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

const expectDomain = async (p: Promise<unknown>, code: string) => {
  await expect(p).rejects.toBeInstanceOf(DomainError);
  await expect(p).rejects.toMatchObject({ code });
};

async function activeCampaign(confidential = false) {
  const adv = await createUser(["ADVERTISER"]);
  const input = campaignInputSchema("submit").parse(
    values(
      confidential
        ? {
            confidential: true,
            publicTitle: "Anuncio sorpresa",
            publicBrief: "Clips de humor para un anuncio que aún es secreto.",
          }
        : {},
    ),
  );
  const c = await createCampaign(adv.id, input, "submit");
  const campaign = await db.campaign.update({
    where: { id: c.id },
    data: { status: "ACTIVE", startsAt: new Date(Date.now() - 3600_000) },
  });
  return { adv, campaign };
}

describe("mensajes entre cliperos y anunciantes", () => {
  it("el clipero abre una conversación en una campaña abierta y es idempotente", async () => {
    const { adv, campaign } = await activeCampaign();
    const clipper = await createUser(["CLIPPER"]);
    const a = await startConversation({
      side: "CLIPPER",
      actorId: clipper.id,
      campaignId: campaign.id,
    });
    const b = await startConversation({
      side: "CLIPPER",
      actorId: clipper.id,
      campaignId: campaign.id,
    });
    expect(b.id).toBe(a.id);
    const conv = await db.conversation.findUniqueOrThrow({ where: { id: a.id } });
    expect(conv).toMatchObject({ advertiserId: adv.id, clipperId: clipper.id });
  });

  it("no se puede conversar en un borrador", async () => {
    const adv = await createUser(["ADVERTISER"]);
    const c = await createCampaign(adv.id, campaignInputSchema("submit").parse(values()), "submit");
    const clipper = await createUser(["CLIPPER"]);
    await expect(
      startConversation({ side: "CLIPPER", actorId: clipper.id, campaignId: c.id }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("en confidenciales exige postularse y el rechazo cierra la conversación", async () => {
    const { adv, campaign } = await activeCampaign(true);
    const clipper = await createUser(["CLIPPER"]);
    const start = () =>
      startConversation({ side: "CLIPPER", actorId: clipper.id, campaignId: campaign.id });
    await expect(start()).rejects.toBeInstanceOf(DomainError);

    const app = await applyToCampaign({ campaignId: campaign.id, clipperId: clipper.id });
    const conv = await start();

    // Antes de ser admitido no ve el nombre real del anunciante.
    const view = await getConversation(conv.id, clipper.id, "CLIPPER");
    expect(view.name).toBe("Anunciante confidencial");
    expect(view.campaignTitle).toBe("Anuncio sorpresa");
    expect(view.canSend).toBe(true);

    await decideApplication({ applicationId: app.id, advertiserId: adv.id, decision: "REJECTED" });
    await expectDomain(
      sendMessage({ conversationId: conv.id, senderId: clipper.id, side: "CLIPPER", body: "hola" }),
      "CHAT_CLOSED",
    );
    expect((await getConversation(conv.id, clipper.id, "CLIPPER")).canSend).toBe(false);
    // El anunciante sí puede seguir escribiendo.
    await sendMessage({
      conversationId: conv.id,
      senderId: adv.id,
      side: "ADVERTISER",
      body: "Gracias",
    });
  });

  it("el anunciante solo escribe a cliperos con clips o postulación en su campaña", async () => {
    const { adv, campaign } = await activeCampaign(true);
    const clipper = await createUser(["CLIPPER"]);
    const start = () =>
      startConversation({
        side: "ADVERTISER",
        actorId: adv.id,
        campaignId: campaign.id,
        clipperId: clipper.id,
      });
    await expectDomain(start(), "CHAT_NOT_ALLOWED");
    await applyToCampaign({ campaignId: campaign.id, clipperId: clipper.id });
    const conv = await start();
    expect(conv.id).toBeTruthy();

    const other = await createUser(["ADVERTISER"]);
    await expect(
      startConversation({
        side: "ADVERTISER",
        actorId: other.id,
        campaignId: campaign.id,
        clipperId: clipper.id,
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("los ajenos no ven ni escriben en la conversación", async () => {
    const { campaign } = await activeCampaign();
    const clipper = await createUser(["CLIPPER"]);
    const intruder = await createUser(["CLIPPER"]);
    const conv = await startConversation({
      side: "CLIPPER",
      actorId: clipper.id,
      campaignId: campaign.id,
    });
    await expect(getConversation(conv.id, intruder.id, "CLIPPER")).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(
      sendMessage({
        conversationId: conv.id,
        senderId: intruder.id,
        side: "CLIPPER",
        body: "hola",
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("cuenta no leídos, marca leído y ordena la bandeja", async () => {
    const { adv, campaign } = await activeCampaign();
    const clipper = await createUser(["CLIPPER"]);
    const conv = await startConversation({
      side: "CLIPPER",
      actorId: clipper.id,
      campaignId: campaign.id,
    });

    await expectDomain(
      sendMessage({ conversationId: conv.id, senderId: clipper.id, side: "CLIPPER", body: "   " }),
      "INVALID_MESSAGE",
    );
    await sendMessage({
      conversationId: conv.id,
      senderId: clipper.id,
      side: "CLIPPER",
      body: "Hola",
    });
    await sendMessage({
      conversationId: conv.id,
      senderId: clipper.id,
      side: "CLIPPER",
      body: "¿Puedo usar música?",
    });

    expect(await unreadMessagesCount(adv.id, "ADVERTISER")).toBe(2);
    expect(await unreadMessagesCount(clipper.id, "CLIPPER")).toBe(0);

    const inbox = await listConversations(adv.id, "ADVERTISER");
    expect(inbox).toHaveLength(1);
    expect(inbox[0]).toMatchObject({
      unread: 2,
      lastMessage: { preview: "¿Puedo usar música?", mine: false },
    });
    expect(inbox[0]!.name).not.toContain("@test.local");

    await markConversationRead(conv.id, adv.id, "ADVERTISER");
    expect(await unreadMessagesCount(adv.id, "ADVERTISER")).toBe(0);

    await sendMessage({
      conversationId: conv.id,
      senderId: adv.id,
      side: "ADVERTISER",
      body: "Sí, claro",
    });
    expect(await unreadMessagesCount(clipper.id, "CLIPPER")).toBe(1);

    const thread = await getConversation(conv.id, clipper.id, "CLIPPER");
    expect(thread.name).toBe("Empresa");
    expect(thread.messages.map((m) => [m.body, m.mine])).toEqual([
      ["Hola", true],
      ["¿Puedo usar música?", true],
      ["Sí, claro", false],
    ]);
  });
});
