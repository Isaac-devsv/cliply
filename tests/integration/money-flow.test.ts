import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { campaignInputSchema } from "@/lib/campaigns/schema";
import { addDays, todayLocalInput, toLocalDateInput } from "@/lib/dates";
import { db } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { accounts, getBalance, getTrialBalance } from "@/lib/ledger";
import { createMockTikTokClient } from "@/lib/tiktok/mock";
import type { TikTokClient } from "@/lib/tiktok/types";
import { canonicalVideoUrl, makeVideoId } from "@/lib/tiktok/url";
import { closeCampaign, closeExpiredCampaigns, createCampaign } from "@/server/campaigns/service";
import { getTopClips } from "@/server/campaigns/top-clips";
import { confirmDeposit, createDeposit } from "@/server/deposits/service";
import {
  captureSnapshots,
  processAllEarnings,
  processEarning,
  releaseDue,
  releaseFlag,
  voidFlag,
} from "@/server/earnings/service";
import { runJob } from "@/server/jobs";
import {
  createPayoutRequest,
  getWallet,
  payPayout,
  rejectPayoutRequest,
  savePayoutMethod,
} from "@/server/payouts/service";
import {
  approveSubmission,
  createSubmission,
  moderateSubmission,
} from "@/server/submissions/service";
import { connectMockAccount } from "@/server/tiktok/accounts";
import { createUser, resetAll } from "./helpers";

beforeEach(resetAll);
afterAll(() => db.$disconnect());

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** TikTok falso con vistas y likes controlados por el test (siempre "del dueño"). */
function fakeTikTok() {
  const stats = new Map<string, { views: number; likes: number }>();
  const base = createMockTikTokClient();
  const client: TikTokClient = {
    ...base,
    async queryVideos(_token, ids) {
      return ids.map((id) => ({
        id,
        createTime: Math.floor(Date.now() / 1000) - 60,
        title: "",
        description: "clip #podcast #publicidad",
        coverImageUrl: null,
        shareUrl: canonicalVideoUrl("x", id),
        viewCount: stats.get(id)?.views ?? 0,
        likeCount: stats.get(id)?.likes ?? 0,
      }));
    },
  };
  const set = (id: string, views: number, likes = Math.floor(views * 0.06)) =>
    stats.set(id, { views, likes });
  return { client, set };
}

const expectDomain = async (p: Promise<unknown>, code: string) => {
  await expect(p).rejects.toBeInstanceOf(DomainError);
  await expect(p).rejects.toMatchObject({ code });
};

async function expectBalanced() {
  const tb = await getTrialBalance();
  expect(tb.balanced).toBe(true);
  expect(tb.totalCents).toBe(0);
}

async function fundedCampaign(opts: { budgetCents?: number; perClipCapCents?: number } = {}) {
  const adv = await createUser(["ADVERTISER"]);
  const admin = await createUser(["ADMIN"]);
  const input = campaignInputSchema("submit").parse({
    title: "Clips del podcast",
    objective: "Llevar más oyentes al podcast",
    description: "Podcast semanal de negocios y emprendimiento en El Salvador.",
    vertical: "PODCASTER",
    rules: "",
    sourceAssets: ["https://drive.google.com/abc"],
    hashtags: ["#podcast"],
    budgetCents: opts.budgetCents ?? 50_000,
    cpmCents: 300,
    perClipCapCents: opts.perClipCapCents ?? 10_000,
    minFollowers: 0,
    startDate: todayLocalInput(),
    endDate: toLocalDateInput(addDays(new Date(), 30)),
    notPoliticalDeclaration: true,
    aiBrief: null,
  });
  const c = await createCampaign(adv.id, input, "submit");
  const dep = await createDeposit({ campaignId: c.id, advertiserId: adv.id, proofUrl: null });
  await confirmDeposit({ depositId: dep.id, adminId: admin.id, providerRef: `REF-${c.id}` });
  // El video del test se publica "ahora"; la campaña empezó hace una hora.
  const campaign = await db.campaign.update({
    where: { id: c.id },
    data: { startsAt: new Date(Date.now() - HOUR) },
  });
  return { adv, admin, campaign };
}

async function approvedClip(
  campaignId: string,
  adminId: string,
  tiktok: TikTokClient,
  clipperId?: string,
  videoId?: string,
) {
  const clipper = clipperId ? { id: clipperId } : await createUser(["CLIPPER"]);
  const account = clipperId
    ? await db.socialAccount.findFirstOrThrow({ where: { clipperId, status: "ACTIVE" } })
    : await connectMockAccount(clipper.id);
  const id = videoId ?? makeVideoId(Date.now() / 1000 - 30, Math.floor(Math.random() * 1e9));
  const sub = await createSubmission(
    {
      clipperId: clipper.id,
      campaignId,
      videoUrl: canonicalVideoUrl(account.username, id),
      disclosureConfirmed: true,
    },
    { tiktok },
  );
  await moderateSubmission(sub.id, null);
  await approveSubmission({ submissionId: sub.id, adminId });
  return { clipperId: clipper.id, submissionId: sub.id, videoId: id };
}

describe("verificación de vistas y ganancias", () => {
  it("snapshot → ganancia en HOLDING que descuenta el escrow; repetir no paga dos veces", async () => {
    const { admin, campaign } = await fundedCampaign();
    const tt = fakeTikTok();
    const clip = await approvedClip(campaign.id, admin.id, tt.client);
    const t0 = new Date();

    tt.set(clip.videoId, 10_000);
    expect(await captureSnapshots({ tiktok: tt.client, now: t0 })).toMatchObject({ captured: 1 });
    expect(await captureSnapshots({ tiktok: tt.client, now: t0 })).toMatchObject({
      captured: 0,
      duplicates: 1,
    });

    const r = await processEarning(clip.submissionId, { now: t0, holdDays: 7 });
    expect(r.status).toBe("created");
    const again = await processEarning(clip.submissionId, { now: t0, holdDays: 7 });
    expect(again.status).toBe("exists");

    const earning = await db.earning.findFirstOrThrow({
      where: { submissionId: clip.submissionId },
    });
    expect(earning).toMatchObject({
      verifiedViews: 10_000,
      grossCents: 3_000,
      clipperCents: 2_250,
      platformCents: 750,
      status: "HOLDING",
    });
    expect(earning.releaseAt.getTime()).toBe(t0.getTime() + 7 * DAY);
    expect(await getBalance(accounts.campaignEscrow(campaign.id))).toBe(47_000);
    expect(await getBalance(accounts.clipperHolding(clip.clipperId))).toBe(2_250);
    expect(await getBalance(accounts.platformRevenue())).toBe(750);

    // Siguiente periodo: solo se pagan las vistas nuevas.
    const t1 = new Date(t0.getTime() + 6 * HOUR);
    tt.set(clip.videoId, 14_000);
    await runJob("snapshots", {
      tiktok: tt.client,
      holdDays: 7,
      snapshotIntervalHours: 6,
      now: t1,
    });
    const all = await db.earning.findMany({
      where: { submissionId: clip.submissionId },
      orderBy: { periodEnd: "asc" },
    });
    expect(all.map((e) => e.verifiedViews)).toEqual([10_000, 4_000]);
    expect(all[1]!.grossCents).toBe(1_200);

    // Un contador que baja no genera nada.
    const t2 = new Date(t1.getTime() + 6 * HOUR);
    tt.set(clip.videoId, 13_000);
    await runJob("snapshots", {
      tiktok: tt.client,
      holdDays: 7,
      snapshotIntervalHours: 6,
      now: t2,
    });
    expect(await db.earning.count()).toBe(2);
    await expectBalanced();
  });

  it("respeta el intervalo de snapshots configurado", async () => {
    const { admin, campaign } = await fundedCampaign();
    const tt = fakeTikTok();
    const clip = await approvedClip(campaign.id, admin.id, tt.client);
    tt.set(clip.videoId, 1_000);
    const t0 = new Date();
    await captureSnapshots({ tiktok: tt.client, now: t0, minIntervalHours: 6 });
    const r = await captureSnapshots({
      tiktok: tt.client,
      now: new Date(t0.getTime() + 2 * HOUR),
      minIntervalHours: 6,
    });
    expect(r.captured).toBe(0);
    expect(await db.viewSnapshot.count()).toBe(1);
  });

  it("limita por el tope por clip y completa la campaña al agotar el escrow", async () => {
    const { admin, campaign } = await fundedCampaign({
      budgetCents: 5_000,
      perClipCapCents: 4_000,
    });
    const tt = fakeTikTok();
    const a = await approvedClip(campaign.id, admin.id, tt.client);
    const b = await approvedClip(campaign.id, admin.id, tt.client);
    tt.set(a.videoId, 1_000_000);
    tt.set(b.videoId, 1_000_000);
    const out = await runJob("snapshots", {
      tiktok: tt.client,
      holdDays: 7,
      snapshotIntervalHours: 0,
    });
    expect(out.earnings).toMatchObject({ created: 2, completedCampaigns: 1 });
    const gross = (await db.earning.findMany({ orderBy: { createdAt: "asc" } })).map(
      (e) => e.grossCents,
    );
    expect(gross).toEqual([4_000, 1_000]); // tope del clip, luego lo que quedaba del escrow
    expect(await getBalance(accounts.campaignEscrow(campaign.id))).toBe(0);
    expect((await db.campaign.findUniqueOrThrow({ where: { id: campaign.id } })).status).toBe(
      "COMPLETED",
    );
    await expectBalanced();
  });
});

describe("antifraude y liberación", () => {
  it("libera las ganancias vencidas y deja retenidas las marcadas", async () => {
    const { admin, campaign } = await fundedCampaign();
    const second = await fundedCampaign();
    const tt = fakeTikTok();
    const honest = await approvedClip(campaign.id, admin.id, tt.client);
    // El mismo video enviado por otro clipero a otra campaña → alerta.
    const dup = await approvedClip(
      second.campaign.id,
      second.admin.id,
      tt.client,
      undefined,
      honest.videoId,
    );
    tt.set(honest.videoId, 10_000);
    const t0 = new Date();
    const r = await runJob("snapshots", {
      tiktok: tt.client,
      holdDays: 7,
      snapshotIntervalHours: 0,
      now: t0,
    });
    expect(r.earnings).toMatchObject({ created: 2, flagged: 2 });
    expect(await db.fraudFlag.count({ where: { resolved: false } })).toBe(2);

    // Antes de la fecha no se libera nada; después siguen bloqueadas por los flags.
    expect(await releaseDue({ now: t0 })).toEqual({ released: 0, blocked: 0 });
    expect(await releaseDue({ now: new Date(t0.getTime() + 8 * DAY) })).toEqual({
      released: 0,
      blocked: 2,
    });

    // El admin libera una alerta y anula la otra.
    const flagHonest = await db.fraudFlag.findFirstOrThrow({
      where: { submissionId: honest.submissionId },
    });
    await releaseFlag({ flagId: flagHonest.id, adminId: admin.id, note: "Es el autor original" });
    expect(await getBalance(accounts.clipperAvailable(honest.clipperId))).toBe(2_250);
    await expectDomain(
      releaseFlag({ flagId: flagHonest.id, adminId: admin.id, note: "" }),
      "RESOLVED",
    );

    const flagDup = await db.fraudFlag.findFirstOrThrow({
      where: { submissionId: dup.submissionId },
    });
    await expectDomain(
      voidFlag({ flagId: flagDup.id, adminId: admin.id, note: "no" }),
      "INVALID_REASON",
    );
    const v = await voidFlag({
      flagId: flagDup.id,
      adminId: admin.id,
      note: "Video robado de otro clipero",
    });
    expect(v).toEqual({ voided: 1, voidedCents: 3_000 });
    expect(await getBalance(accounts.campaignEscrow(second.campaign.id))).toBe(50_000);
    expect(await getBalance(accounts.clipperHolding(dup.clipperId))).toBe(0);
    expect(
      (await db.submission.findUniqueOrThrow({ where: { id: dup.submissionId } })).status,
    ).toBe("REJECTED");
    await expectBalanced();
  });

  it("la liberación es idempotente y solo toca ganancias vencidas", async () => {
    const { admin, campaign } = await fundedCampaign();
    const tt = fakeTikTok();
    const clip = await approvedClip(campaign.id, admin.id, tt.client);
    tt.set(clip.videoId, 20_000);
    const t0 = new Date();
    await runJob("snapshots", {
      tiktok: tt.client,
      holdDays: 7,
      snapshotIntervalHours: 0,
      now: t0,
    });
    const later = new Date(t0.getTime() + 7 * DAY + 1);
    expect(await releaseDue({ now: later })).toEqual({ released: 1, blocked: 0 });
    expect(await releaseDue({ now: later })).toEqual({ released: 0, blocked: 0 });
    expect(await getWallet(clip.clipperId)).toEqual({
      holdingCents: 0,
      availableCents: 4_500,
      pendingCents: 0,
    });
    await expectBalanced();
  });
});

describe("retiros", () => {
  /** Identidad aprobada directamente (el flujo completo se prueba en identity.test.ts). */
  async function approveIdentity(userId: string) {
    await db.identityVerification.create({
      data: {
        userId,
        status: "APPROVED",
        fullName: "Ana Pérez",
        docType: "DUI",
        docNumberEnc: "x",
        docLast4: "0000",
        birthDate: new Date("1995-01-01T00:00:00Z"),
        docFrontKey: "identity/00000000-0000-0000-0000-000000000000.png",
        selfieKey: "identity/00000000-0000-0000-0000-000000000001.png",
      },
    });
  }

  async function clipperWithAvailable(cents: number) {
    const { admin, campaign } = await fundedCampaign();
    const tt = fakeTikTok();
    const clip = await approvedClip(campaign.id, admin.id, tt.client);
    tt.set(clip.videoId, Math.ceil((cents / 0.75) * (1000 / 300)));
    await runJob("all", {
      sendEmail: async () => {},
      tiktok: tt.client,
      holdDays: 0,
      snapshotIntervalHours: 0,
      now: new Date(),
    });
    return { admin, clipperId: clip.clipperId };
  }

  it("solicitar → pagar mueve el dinero fuera de Cliply", async () => {
    const { admin, clipperId } = await clipperWithAvailable(3_000);
    const available = (await getWallet(clipperId)).availableCents;
    expect(available).toBeGreaterThanOrEqual(3_000);

    await expectDomain(
      createPayoutRequest({ clipperId, amountCents: 2_500, minCents: 2_000 }),
      "NO_METHOD",
    );
    await savePayoutMethod(clipperId, {
      method: "MOBILE_WALLET",
      provider: "Tigo Money",
      accountHolder: "Ana Pérez",
      phone: "71234567",
    });
    const stored = await db.clipperProfile.findUniqueOrThrow({ where: { userId: clipperId } });
    expect(stored.payoutDetailsEnc).not.toContain("71234567");

    // Sin identidad verificada no se puede retirar.
    await expectDomain(
      createPayoutRequest({ clipperId, amountCents: 2_500, minCents: 2_000 }),
      "IDENTITY_REQUIRED",
    );
    await approveIdentity(clipperId);

    await expectDomain(
      createPayoutRequest({ clipperId, amountCents: 1_000, minCents: 2_000 }),
      "BELOW_MIN",
    );
    await expectDomain(
      createPayoutRequest({ clipperId, amountCents: available + 1, minCents: 2_000 }),
      "INSUFFICIENT",
    );
    const payout = await createPayoutRequest({ clipperId, amountCents: 2_500, minCents: 2_000 });
    await expectDomain(
      createPayoutRequest({ clipperId, amountCents: 2_000, minCents: 2_000 }),
      "OPEN_PAYOUT",
    );
    expect(await getWallet(clipperId)).toMatchObject({
      availableCents: available - 2_500,
      pendingCents: 2_500,
    });

    await payPayout({ payoutId: payout.id, adminId: admin.id, reference: "TIGO-123" });
    await payPayout({ payoutId: payout.id, adminId: admin.id, reference: "TIGO-123" }); // idempotente
    expect(await getWallet(clipperId)).toMatchObject({
      pendingCents: 0,
      availableCents: available - 2_500,
    });
    await expectDomain(
      rejectPayoutRequest({ payoutId: payout.id, adminId: admin.id, reason: "tarde" + "....." }),
      "INVALID_STATUS",
    );
    await expectBalanced();
  });

  it("rechazar devuelve el saldo al disponible", async () => {
    const { admin, clipperId } = await clipperWithAvailable(3_000);
    await savePayoutMethod(clipperId, {
      method: "BANK_TRANSFER",
      bankName: "Banco Agrícola",
      accountHolder: "Ana Pérez",
      accountType: "AHORRO",
      accountNumber: "001234567890",
    });
    await approveIdentity(clipperId);
    const before = (await getWallet(clipperId)).availableCents;
    const payout = await createPayoutRequest({ clipperId, amountCents: 2_000, minCents: 2_000 });
    await rejectPayoutRequest({
      payoutId: payout.id,
      adminId: admin.id,
      reason: "La cuenta no existe",
    });
    expect(await getWallet(clipperId)).toMatchObject({ availableCents: before, pendingCents: 0 });
    await expectBalanced();
  });
});

describe("cierre y reembolso", () => {
  it("cancelar devuelve el escrow sobrante al anunciante, una sola vez", async () => {
    const { adv, admin, campaign } = await fundedCampaign();
    const tt = fakeTikTok();
    const clip = await approvedClip(campaign.id, admin.id, tt.client);
    tt.set(clip.videoId, 10_000);
    await runJob("snapshots", { tiktok: tt.client, holdDays: 7, snapshotIntervalHours: 0 });

    const other = await createUser(["ADVERTISER"]);
    await expect(
      closeCampaign({
        campaignId: campaign.id,
        to: "CANCELLED",
        actorId: other.id,
        advertiserId: other.id,
      }),
    ).rejects.toThrow();

    const r = await closeCampaign({
      campaignId: campaign.id,
      to: "CANCELLED",
      actorId: adv.id,
      advertiserId: adv.id,
    });
    expect(r.campaign.status).toBe("CANCELLED");
    expect(r.refundedCents).toBe(47_000);
    const again = await closeCampaign({
      campaignId: campaign.id,
      to: "CANCELLED",
      actorId: adv.id,
      advertiserId: adv.id,
    });
    expect(again.refundedCents).toBe(0);
    expect(await getBalance(accounts.advertiserCash(adv.id))).toBe(47_000);
    expect(await getBalance(accounts.campaignEscrow(campaign.id))).toBe(0);

    // Después del cierre ya no se toman snapshots ni se crean ganancias.
    tt.set(clip.videoId, 50_000);
    const out = await runJob("snapshots", {
      tiktok: tt.client,
      holdDays: 7,
      snapshotIntervalHours: 0,
    });
    expect(out.earnings).toMatchObject({ created: 0 });

    // Si se anula una ganancia después del cierre, ese dinero también vuelve al anunciante.
    await db.fraudFlag.create({
      data: { submissionId: clip.submissionId, reason: "Revisión manual", severity: "MEDIUM" },
    });
    const flag = await db.fraudFlag.findFirstOrThrow();
    await voidFlag({ flagId: flag.id, adminId: admin.id, note: "Vistas compradas" });
    expect(await getBalance(accounts.advertiserCash(adv.id))).toBe(50_000);
    expect(await getBalance(accounts.campaignEscrow(campaign.id))).toBe(0);
    await expectBalanced();
  });

  it("el job cierra campañas vencidas y reembolsa", async () => {
    const { adv, campaign } = await fundedCampaign();
    await db.campaign.update({
      where: { id: campaign.id },
      data: { endsAt: new Date(Date.now() - HOUR) },
    });
    expect(await closeExpiredCampaigns()).toEqual({ closed: 1, refundedCents: 50_000 });
    expect(await closeExpiredCampaigns()).toEqual({ closed: 0, refundedCents: 0 });
    expect((await db.campaign.findUniqueOrThrow({ where: { id: campaign.id } })).status).toBe(
      "COMPLETED",
    );
    expect(await getBalance(accounts.advertiserCash(adv.id))).toBe(50_000);
    await expectBalanced();
  });
});

describe("processAllEarnings", () => {
  it("no procesa envíos sin snapshots", async () => {
    expect(await processAllEarnings({ holdDays: 7 })).toMatchObject({ created: 0, skipped: 0 });
  });
});

describe("top clips", () => {
  it("ordena por vistas verificadas y oculta el @ de quien no está en el ranking", async () => {
    const { admin, campaign } = await fundedCampaign();
    const tt = fakeTikTok();
    const a = await approvedClip(campaign.id, admin.id, tt.client);
    const b = await approvedClip(campaign.id, admin.id, tt.client);
    await db.user.update({ where: { id: b.clipperId }, data: { showInRanking: false } });
    tt.set(a.videoId, 1_000);
    tt.set(b.videoId, 5_000);
    await captureSnapshots({ tiktok: tt.client, now: new Date() });
    await processAllEarnings({ now: new Date(), holdDays: 7 });

    const top = await getTopClips(campaign.id);
    expect(top.map((t) => t.submissionId)).toEqual([b.submissionId, a.submissionId]);
    expect(top[0]).toMatchObject({ views: 5_000, username: null });
    expect(top[1]!.username).toMatch(/.+/);
    expect(top[0]!.earnedCents).toBeGreaterThan(0);
  });
});
