import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { campaignInputSchema } from "@/lib/campaigns/schema";
import { addDays, todayLocalInput, toLocalDateInput } from "@/lib/dates";
import { db } from "@/lib/db";
import { DomainError, NotFoundError } from "@/lib/errors";
import { createMockTikTokClient } from "@/lib/tiktok/mock";
import { canonicalVideoUrl, makeVideoId } from "@/lib/tiktok/url";
import { applyToCampaign, decideApplication, isAdmitted } from "@/server/campaigns/applications";
import { createCampaign } from "@/server/campaigns/service";
import { createSubmission } from "@/server/submissions/service";
import { connectMockAccount } from "@/server/tiktok/accounts";
import { createUser, resetAll } from "./helpers";

beforeEach(resetAll);
afterAll(() => db.$disconnect());

const tiktok = createMockTikTokClient();

const values = (extra: Record<string, unknown> = {}) => ({
  title: "Gira secreta del podcast",
  objective: "Anunciar la gira antes que nadie",
  description: "Gira de grabaciones en vivo por todo El Salvador con invitados sorpresa.",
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

const expectDomain = async (p: Promise<unknown>, code: string) => {
  await expect(p).rejects.toBeInstanceOf(DomainError);
  await expect(p).rejects.toMatchObject({ code });
};

async function confidentialCampaign() {
  const adv = await createUser(["ADVERTISER"]);
  const input = campaignInputSchema("submit").parse(
    values({
      confidential: true,
      publicTitle: "Anuncio sorpresa",
      publicBrief: "Clips de humor para un anuncio que aún es secreto.",
    }),
  );
  const c = await createCampaign(adv.id, input, "submit");
  const campaign = await db.campaign.update({
    where: { id: c.id },
    data: { status: "ACTIVE", startsAt: new Date(Date.now() - 3600_000) },
  });
  return { adv, campaign };
}

describe("campañas confidenciales", () => {
  it("exige título y descripción públicos", () => {
    const r = campaignInputSchema("submit").safeParse(values({ confidential: true }));
    expect(r.success).toBe(false);
    const keys = r.success ? [] : r.error.issues.map((i) => i.path[0]);
    expect(keys).toEqual(expect.arrayContaining(["publicTitle", "publicBrief"]));
  });

  it("guarda los campos públicos solo si es confidencial", async () => {
    const adv = await createUser(["ADVERTISER"]);
    const plain = await createCampaign(
      adv.id,
      campaignInputSchema("submit").parse(values({ publicTitle: "No debería guardarse" })),
      "submit",
    );
    expect(plain).toMatchObject({ confidential: false, publicTitle: null });
  });

  it("solo los admitidos pueden enviar clips", async () => {
    const { adv, campaign } = await confidentialCampaign();
    const clipper = await createUser(["CLIPPER"]);
    const account = await connectMockAccount(clipper.id);
    const url = () =>
      canonicalVideoUrl(account.username, makeVideoId(Date.now() / 1000 - 60, Math.random() * 1e9));
    const submit = () =>
      createSubmission(
        {
          clipperId: clipper.id,
          campaignId: campaign.id,
          videoUrl: url(),
          disclosureConfirmed: true,
        },
        { tiktok },
      );

    await expectDomain(submit(), "NOT_ADMITTED");
    const app = await applyToCampaign({
      campaignId: campaign.id,
      clipperId: clipper.id,
      message: "Hola",
    });
    expect(app.status).toBe("PENDING");
    await expectDomain(submit(), "NOT_ADMITTED");
    expect(await isAdmitted(campaign, clipper.id)).toBe(false);

    await decideApplication({ applicationId: app.id, advertiserId: adv.id, decision: "APPROVED" });
    expect(await isAdmitted(campaign, clipper.id)).toBe(true);
    const sub = await submit();
    expect(sub.status).toBe("PENDING_AI");
  });

  it("solo el dueño decide y una postulación rechazada no se reenvía", async () => {
    const { adv, campaign } = await confidentialCampaign();
    const other = await createUser(["ADVERTISER"]);
    const clipper = await createUser(["CLIPPER"]);
    const app = await applyToCampaign({ campaignId: campaign.id, clipperId: clipper.id });
    await expect(
      decideApplication({ applicationId: app.id, advertiserId: other.id, decision: "APPROVED" }),
    ).rejects.toBeInstanceOf(NotFoundError);

    await decideApplication({ applicationId: app.id, advertiserId: adv.id, decision: "REJECTED" });
    await expectDomain(
      applyToCampaign({ campaignId: campaign.id, clipperId: clipper.id }),
      "ALREADY_DECIDED",
    );
    // El anunciante puede reconsiderar y admitirlo.
    const ok = await decideApplication({
      applicationId: app.id,
      advertiserId: adv.id,
      decision: "APPROVED",
    });
    expect(ok.status).toBe("APPROVED");
    await expectDomain(
      decideApplication({ applicationId: app.id, advertiserId: adv.id, decision: "REJECTED" }),
      "ALREADY_APPROVED",
    );
  });

  it("las campañas abiertas no usan postulaciones", async () => {
    const adv = await createUser(["ADVERTISER"]);
    const c = await createCampaign(adv.id, campaignInputSchema("submit").parse(values()), "submit");
    await db.campaign.update({ where: { id: c.id }, data: { status: "ACTIVE" } });
    const clipper = await createUser(["CLIPPER"]);
    await expectDomain(
      applyToCampaign({ campaignId: c.id, clipperId: clipper.id }),
      "NOT_CONFIDENTIAL",
    );
    expect(await isAdmitted(c, clipper.id)).toBe(true);
  });
});

describe("campañas políticas", () => {
  it("la cuenta política declara el contenido en vez de negarlo", async () => {
    const schema = campaignInputSchema("submit", undefined, { political: true });
    expect(schema.safeParse(values({ notPoliticalDeclaration: false })).success).toBe(false);
    const ok = schema.parse(values({ notPoliticalDeclaration: false, politicalAck: true }));
    const adv = await createUser(["ADVERTISER"]);
    const c = await createCampaign(adv.id, ok, "submit", undefined, { political: true });
    expect(c).toMatchObject({ politicalContent: true, notPoliticalDeclaration: false });
  });
});
