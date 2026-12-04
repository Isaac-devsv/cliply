import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { AiModerationOutput } from "@/lib/ai/moderation";
import { campaignInputSchema } from "@/lib/campaigns/schema";
import { addDays, todayLocalInput, toLocalDateInput } from "@/lib/dates";
import { db } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { createMockTikTokClient } from "@/lib/tiktok/mock";
import type { TikTokClient } from "@/lib/tiktok/types";
import { canonicalVideoUrl, makeVideoId } from "@/lib/tiktok/url";
import { createCampaign } from "@/server/campaigns/service";
import {
  approveSubmission,
  createSubmission,
  moderateSubmission,
  rejectSubmission,
  requeueForModeration,
} from "@/server/submissions/service";
import {
  connectMockAccount,
  disconnectTikTok,
  getActiveTikTokAccount,
} from "@/server/tiktok/accounts";
import { createUser, resetAll } from "./helpers";

beforeEach(resetAll);
afterAll(() => db.$disconnect());

const tiktok = createMockTikTokClient();

const expectDomain = async (p: Promise<unknown>, code: string) => {
  await expect(p).rejects.toBeInstanceOf(DomainError);
  await expect(p).rejects.toMatchObject({ code });
};

async function activeCampaign(overrides: { minFollowers?: number } = {}) {
  const adv = await createUser(["ADVERTISER"]);
  const input = campaignInputSchema("submit").parse({
    title: "Clips del podcast",
    objective: "Llevar más oyentes al podcast",
    description: "Podcast semanal de negocios y emprendimiento en El Salvador.",
    vertical: "PODCASTER",
    rules: "",
    sourceAssets: ["https://drive.google.com/abc"],
    hashtags: ["#podcast"],
    budgetCents: 50_000,
    cpmCents: 300,
    perClipCapCents: 10_000,
    minFollowers: overrides.minFollowers ?? 0,
    startDate: todayLocalInput(),
    endDate: toLocalDateInput(addDays(new Date(), 30)),
    notPoliticalDeclaration: true,
    aiBrief: null,
  });
  const c = await createCampaign(adv.id, input, "submit");
  // Activación directa: el fondeo ya está cubierto por los tests de campañas.
  return db.campaign.update({
    where: { id: c.id },
    data: { status: "ACTIVE", startsAt: new Date(Date.now() - 3600_000) },
  });
}

async function connectedClipper() {
  const clipper = await createUser(["CLIPPER"]);
  const account = await connectMockAccount(clipper.id);
  return { clipper, account };
}

const freshUrl = (username: string, secondsAgo = 60, salt = Math.floor(Math.random() * 1e9)) =>
  canonicalVideoUrl(username, makeVideoId(Date.now() / 1000 - secondsAgo, salt));

const aiOk: AiModerationOutput = {
  fitsBrief: true,
  brandSafe: true,
  political: false,
  disclosureLikely: true,
  issues: [],
  recommendation: "APPROVE",
  summary: "Cumple el brief.",
};

describe("cuentas de TikTok (mock)", () => {
  it("conecta con el token cifrado y es idempotente", async () => {
    const { clipper, account } = await connectedClipper();
    expect(account.isMock).toBe(true);
    expect(account.accessTokenEnc).not.toContain("mock:");
    const again = await connectMockAccount(clipper.id);
    expect(again.id).toBe(account.id);
    expect(await db.socialAccount.count()).toBe(1);
  });

  it("exige perfil de clipero", async () => {
    const adv = await createUser(["ADVERTISER"]);
    await expectDomain(connectMockAccount(adv.id), "NO_PROFILE");
  });

  it("no permite vincular la misma cuenta de TikTok a dos cliperos", async () => {
    const { clipper, account } = await connectedClipper();
    const other = await createUser(["CLIPPER"]);
    // La cuenta de TikTok de `clipper` queda vinculada a `other`; `clipper` intenta reconectarla.
    await db.socialAccount.update({ where: { id: account.id }, data: { clipperId: other.id } });
    await expectDomain(connectMockAccount(clipper.id), "ALREADY_LINKED");
  });

  it("desconectar revoca y borra los tokens", async () => {
    const { clipper, account } = await connectedClipper();
    await disconnectTikTok(clipper.id, tiktok);
    const after = await db.socialAccount.findUniqueOrThrow({ where: { id: account.id } });
    expect(after).toMatchObject({ status: "REVOKED", accessTokenEnc: null });
    expect(await getActiveTikTokAccount(clipper.id)).toBeNull();
  });
});

describe("envío de clips", () => {
  it("crea el envío verificando el video con la API y guarda la descripción", async () => {
    const campaign = await activeCampaign();
    const { clipper, account } = await connectedClipper();
    const sub = await createSubmission(
      {
        clipperId: clipper.id,
        campaignId: campaign.id,
        videoUrl: freshUrl(account.username),
        disclosureConfirmed: true,
        mockCaption: "Mi clip #podcast #publicidad",
      },
      { tiktok },
    );
    expect(sub).toMatchObject({
      status: "PENDING_AI",
      socialAccountId: account.id,
      caption: "Mi clip #podcast #publicidad",
      disclosureConfirmed: true,
    });
    expect(await db.auditLog.count({ where: { action: "submission.create" } })).toBe(1);
  });

  it("aplica las reglas de elegibilidad", async () => {
    const campaign = await activeCampaign();
    const { clipper, account } = await connectedClipper();
    const base = {
      clipperId: clipper.id,
      campaignId: campaign.id,
      videoUrl: freshUrl(account.username),
      disclosureConfirmed: true,
    };
    await expectDomain(
      createSubmission({ ...base, disclosureConfirmed: false }, { tiktok }),
      "NO_DISCLOSURE",
    );
    await expectDomain(
      createSubmission({ ...base, videoUrl: "https://vm.tiktok.com/ZM123/" }, { tiktok }),
      "SHORT_URL",
    );
    await expectDomain(
      createSubmission({ ...base, videoUrl: "https://youtube.com/watch?v=1" }, { tiktok }),
      "INVALID_URL",
    );
    await expectDomain(
      createSubmission({ ...base, videoUrl: freshUrl(account.username, 2 * 86_400) }, { tiktok }),
      "TOO_OLD",
    );

    await createSubmission(base, { tiktok });
    await expectDomain(createSubmission(base, { tiktok }), "DUPLICATE");

    const noAccount = await createUser(["CLIPPER"]);
    await expectDomain(
      createSubmission({ ...base, clipperId: noAccount.id }, { tiktok }),
      "NO_TIKTOK",
    );

    await db.campaign.update({ where: { id: campaign.id }, data: { status: "PAUSED" } });
    await expectDomain(
      createSubmission({ ...base, videoUrl: freshUrl(account.username) }, { tiktok }),
      "CAMPAIGN_CLOSED",
    );
  });

  it("exige los seguidores mínimos", async () => {
    const campaign = await activeCampaign({ minFollowers: 10_000_000 });
    const { clipper, account } = await connectedClipper();
    await expectDomain(
      createSubmission(
        {
          clipperId: clipper.id,
          campaignId: campaign.id,
          videoUrl: freshUrl(account.username),
          disclosureConfirmed: true,
        },
        { tiktok },
      ),
      "MIN_FOLLOWERS",
    );
  });

  it("rechaza videos que no son del dueño del token", async () => {
    const campaign = await activeCampaign();
    const { clipper, account } = await connectedClipper();
    const notMine: TikTokClient = { ...tiktok, queryVideos: async () => [] };
    await expectDomain(
      createSubmission(
        {
          clipperId: clipper.id,
          campaignId: campaign.id,
          videoUrl: freshUrl(account.username),
          disclosureConfirmed: true,
        },
        { tiktok: notMine },
      ),
      "NOT_OWNER",
    );
  });

  it("ignora la descripción simulada fuera del modo mock", async () => {
    const campaign = await activeCampaign();
    const { clipper, account } = await connectedClipper();
    const live: TikTokClient = { ...tiktok, mode: "live" };
    const sub = await createSubmission(
      {
        clipperId: clipper.id,
        campaignId: campaign.id,
        videoUrl: freshUrl(account.username),
        disclosureConfirmed: true,
        mockCaption: "texto inventado",
      },
      { tiktok: live },
    );
    expect(sub.caption).not.toContain("texto inventado");
  });
});

describe("moderación y revisión", () => {
  async function submitted(caption: string) {
    const campaign = await activeCampaign();
    const { clipper, account } = await connectedClipper();
    const admin = await createUser(["ADMIN"]);
    const sub = await createSubmission(
      {
        clipperId: clipper.id,
        campaignId: campaign.id,
        videoUrl: freshUrl(account.username),
        disclosureConfirmed: true,
        mockCaption: caption,
      },
      { tiktok },
    );
    return { sub, admin, campaign };
  }

  it("pasa a revisión humana y es idempotente", async () => {
    const { sub } = await submitted("Clip #podcast #publicidad");
    const model = vi.fn(async () => aiOk);
    const r1 = await moderateSubmission(sub.id, model, { modelName: "test-model" });
    expect(r1.status).toBe("PENDING_REVIEW");
    expect(r1.aiReview).toMatchObject({
      source: "ai",
      recommendation: "APPROVE",
      model: "test-model",
    });
    const r2 = await moderateSubmission(sub.id, model);
    expect(r2.status).toBe("PENDING_REVIEW");
    expect(model).toHaveBeenCalledOnce();
    expect(await db.auditLog.count({ where: { action: "submission.moderated" } })).toBe(1);
  });

  it("marca el contenido político aunque no haya IA", async () => {
    const { sub, admin } = await submitted("Vota por el candidato #podcast #publicidad");
    const r = await moderateSubmission(sub.id, null);
    expect(r.status).toBe("FLAGGED");
    expect(r.aiReview).toMatchObject({
      source: "rules",
      political: true,
      recommendation: "REJECT",
    });

    await expectDomain(approveSubmission({ submissionId: sub.id, adminId: admin.id }), "FLAGGED");
    const ok = await approveSubmission({
      submissionId: sub.id,
      adminId: admin.id,
      overridePolitical: true,
    });
    expect(ok).toMatchObject({ status: "APPROVED", reviewerId: admin.id });
  });

  it("nunca aprueba sin revisión humana ni dos veces", async () => {
    const { sub, admin } = await submitted("Clip #podcast #publicidad");
    await expectDomain(
      approveSubmission({ submissionId: sub.id, adminId: admin.id }),
      "INVALID_STATUS",
    );
    await moderateSubmission(sub.id, async () => aiOk);
    const approved = await approveSubmission({ submissionId: sub.id, adminId: admin.id });
    expect(approved.status).toBe("APPROVED");
    expect(approved.reviewedAt).not.toBeNull();
    await expectDomain(
      approveSubmission({ submissionId: sub.id, adminId: admin.id }),
      "INVALID_STATUS",
    );
    await expectDomain(
      rejectSubmission({ submissionId: sub.id, adminId: admin.id, reason: "Cambié de opinión" }),
      "INVALID_STATUS",
    );
  });

  it("no aprueba clips de campañas cerradas", async () => {
    const { sub, admin, campaign } = await submitted("Clip #podcast #publicidad");
    await moderateSubmission(sub.id, null);
    await db.campaign.update({ where: { id: campaign.id }, data: { status: "COMPLETED" } });
    await expectDomain(
      approveSubmission({ submissionId: sub.id, adminId: admin.id }),
      "CAMPAIGN_CLOSED",
    );
  });

  it("rechaza con motivo obligatorio", async () => {
    const { sub, admin } = await submitted("Clip");
    await moderateSubmission(sub.id, null);
    expect(() =>
      rejectSubmission({ submissionId: sub.id, adminId: admin.id, reason: "no" }),
    ).toThrow(DomainError);
    const r = await rejectSubmission({
      submissionId: sub.id,
      adminId: admin.id,
      reason: "Falta el hashtag",
    });
    expect(r).toMatchObject({ status: "REJECTED", rejectionReason: "Falta el hashtag" });
  });

  it("permite reanalizar un envío pendiente", async () => {
    const { sub, admin } = await submitted("Clip #podcast #publicidad");
    await moderateSubmission(sub.id, null);
    const requeued = await requeueForModeration({ submissionId: sub.id, adminId: admin.id });
    expect(requeued).toMatchObject({ status: "PENDING_AI", aiReview: null });
    const r = await moderateSubmission(sub.id, async () => aiOk);
    expect(r.aiReview).toMatchObject({ source: "ai" });
  });
});
