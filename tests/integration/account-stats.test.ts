import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";
import { encrypt } from "@/lib/crypto";
import { exportUserData, requestAccountDeletion, updatePrivacy } from "@/server/account/service";
import { generateCampaignSummary } from "@/server/campaigns/summary";
import { getClipperRanking, getClipperStats, getDailyViews } from "@/server/stats/service";
import { createUser, resetAll, uid } from "./helpers";

beforeEach(resetAll);
afterAll(() => db.$disconnect());

const now = new Date("2026-12-04T18:00:00Z");

async function setup() {
  const adv = await createUser(["ADVERTISER"]);
  const clipper = await createUser(["CLIPPER"]);
  const other = await createUser(["CLIPPER"]);
  const campaign = await db.campaign.create({
    data: {
      advertiserId: adv.id,
      title: "Campaña",
      objective: "Objetivo",
      description: "Descripción",
      vertical: "BRAND",
      sourceAssets: [],
      rules: "Reglas",
      hashtags: [],
      cpmCents: 300,
      budgetCents: 10_000,
      perClipCapCents: 5_000,
      startsAt: new Date("2026-11-20T00:00:00Z"),
      endsAt: new Date("2026-12-31T00:00:00Z"),
      status: "ACTIVE",
    },
  });
  async function clip(userId: string, views: number[]) {
    const account = await db.socialAccount.create({
      data: {
        clipperId: userId,
        platform: "TIKTOK",
        externalUserId: uid("tt"),
        username: `u_${userId.slice(-4)}`,
        accessTokenEnc: encrypt("secreto-token"),
      },
    });
    const sub = await db.submission.create({
      data: {
        campaignId: campaign.id,
        clipperId: userId,
        socialAccountId: account.id,
        videoUrl: "https://www.tiktok.com/@x/video/1",
        externalVideoId: uid("v"),
        disclosureConfirmed: true,
        status: "APPROVED",
      },
    });
    for (const [i, v] of views.entries()) {
      const at = new Date(now.getTime() - (views.length - 1 - i) * 86_400_000);
      await db.viewSnapshot.create({
        data: { submissionId: sub.id, viewCount: v, capturedAt: at, capturedHour: at },
      });
    }
    return sub;
  }
  await clip(clipper.id, [100, 300]);
  await clip(other.id, [1000]);
  return { adv, clipper, other, campaign };
}

describe("estadísticas", () => {
  it("ranking por último snapshot y respeta la privacidad", async () => {
    const { clipper, other } = await setup();
    let r = await getClipperRanking(10);
    expect(r.map((x) => [x.userId, x.views])).toEqual([
      [other.id, 1000],
      [clipper.id, 300],
    ]);
    expect(r[0]?.publicCode).toMatch(/^C\d{7}$/);
    await updatePrivacy({ userId: other.id, showInRanking: false });
    r = await getClipperRanking(10);
    expect(r.map((x) => x.userId)).toEqual([clipper.id]);
  });

  it("vistas por día y estadísticas del clipero", async () => {
    const { clipper, campaign } = await setup();
    const d = await getDailyViews({ clipperId: clipper.id }, 2, now);
    expect(d.map((x) => x.views)).toEqual([100, 200]);
    const all = await getDailyViews({ campaignId: campaign.id }, 2, now);
    expect(all.map((x) => x.views)).toEqual([100, 1200]);
    const s = await getClipperStats(clipper.id, now);
    expect(s.verifiedViews).toBe(300);
    expect(s.approvedClips).toBe(1);
  });
});

describe("cuenta", () => {
  it("la exportación nunca incluye tokens", async () => {
    const { clipper } = await setup();
    const data = JSON.stringify(await exportUserData(clipper.id));
    expect(data).not.toContain("secreto-token");
    expect(data).not.toContain("accessTokenEnc");
    expect(data).toContain(clipper.email);
  });

  it("la solicitud de eliminación es idempotente", async () => {
    const { clipper } = await setup();
    expect((await requestAccountDeletion({ userId: clipper.id })).alreadyRequested).toBe(false);
    expect((await requestAccountDeletion({ userId: clipper.id })).alreadyRequested).toBe(true);
    expect(await db.auditLog.count({ where: { action: "user.deletion_requested" } })).toBe(1);
  });
});

describe("resumen de campaña", () => {
  it("solo el dueño puede generarlo y se reutiliza durante el enfriamiento", async () => {
    const { adv, other, campaign } = await setup();
    await expect(
      generateCampaignSummary(
        { campaignId: campaign.id, advertiserId: other.id },
        { model: null, now },
      ),
    ).rejects.toBeInstanceOf(NotFoundError);

    const first = await generateCampaignSummary(
      { campaignId: campaign.id, advertiserId: adv.id },
      { model: null, now },
    );
    expect(first.cached).toBe(false);
    expect(first.summary.source).toBe("template");
    const again = await generateCampaignSummary(
      { campaignId: campaign.id, advertiserId: adv.id },
      { model: null, now: new Date(now.getTime() + 60_000) },
    );
    expect(again.cached).toBe(true);
    const later = await generateCampaignSummary(
      { campaignId: campaign.id, advertiserId: adv.id },
      { model: null, now: new Date(now.getTime() + 11 * 60_000) },
    );
    expect(later.cached).toBe(false);
  });
});
