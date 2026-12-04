import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { campaignInputSchema, type CampaignInput } from "@/lib/campaigns/schema";
import { todayLocalInput, toLocalDateInput, addDays } from "@/lib/dates";
import { db } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { accounts, getBalance, getTrialBalance } from "@/lib/ledger";
import {
  cancelUnfundedCampaign,
  createCampaign,
  deleteDraft,
  getFundingStatus,
  pauseCampaign,
  resumeCampaign,
  updateCampaign,
} from "@/server/campaigns/service";
import { confirmDeposit, createDeposit, rejectDeposit } from "@/server/deposits/service";
import { createUser, resetAll } from "./helpers";

beforeEach(resetAll);
afterAll(() => db.$disconnect());

function input(overrides: Partial<Record<string, unknown>> = {}): CampaignInput {
  const today = todayLocalInput();
  return campaignInputSchema("submit").parse({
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
    minFollowers: 0,
    startDate: today,
    endDate: toLocalDateInput(addDays(new Date(), 30)),
    notPoliticalDeclaration: true,
    aiBrief: null,
    ...overrides,
  });
}

async function fundedSetup() {
  const adv = await createUser(["ADVERTISER"]);
  const admin = await createUser(["ADMIN"]);
  const campaign = await createCampaign(adv.id, input(), "submit");
  const deposit = await createDeposit({
    campaignId: campaign.id,
    advertiserId: adv.id,
    proofUrl: "proofs/00000000-0000-4000-8000-000000000000.pdf",
  });
  return { adv, admin, campaign, deposit };
}

const expectDomain = async (p: Promise<unknown>, code: string) => {
  await expect(p).rejects.toBeInstanceOf(DomainError);
  await expect(p).rejects.toMatchObject({ code });
};

describe("campañas", () => {
  it("crea borradores y campañas pendientes de fondeo con fechas locales", async () => {
    const adv = await createUser(["ADVERTISER"]);
    const draft = await createCampaign(adv.id, input(), "draft");
    expect(draft.status).toBe("DRAFT");
    expect(draft.clipperShareBps).toBe(7500);
    expect(toLocalDateInput(draft.startsAt)).toBe(todayLocalInput());
    const sub = await createCampaign(adv.id, input(), "submit");
    expect(sub.status).toBe("PENDING_FUNDING");
    expect(await db.auditLog.count({ where: { entity: "Campaign" } })).toBe(2);
  });

  it("solo el dueño puede editar, y no con un depósito en revisión", async () => {
    const { adv, campaign } = await fundedSetup();
    const other = await createUser(["ADVERTISER"]);
    await expectDomain(updateCampaign(campaign.id, other.id, input(), "submit"), "NOT_FOUND");
    await expectDomain(updateCampaign(campaign.id, adv.id, input(), "submit"), "NOT_EDITABLE");
  });

  it("permite volver a borrador y editar mientras no haya dinero", async () => {
    const adv = await createUser(["ADVERTISER"]);
    const c = await createCampaign(adv.id, input(), "submit");
    const updated = await updateCampaign(c.id, adv.id, input({ title: "Nuevo título" }), "draft");
    expect(updated).toMatchObject({ status: "DRAFT", title: "Nuevo título" });
  });

  it("borra borradores, cancela sin fondos y bloquea acciones inválidas", async () => {
    const adv = await createUser(["ADVERTISER"]);
    const d = await createCampaign(adv.id, input(), "draft");
    await deleteDraft(d.id, adv.id);
    expect(await db.campaign.count()).toBe(0);

    const p = await createCampaign(adv.id, input(), "submit");
    await expectDomain(deleteDraft(p.id, adv.id), "INVALID_STATUS");
    await expectDomain(pauseCampaign(p.id, adv.id), "INVALID_STATUS");
    expect((await cancelUnfundedCampaign(p.id, adv.id)).status).toBe("CANCELLED");
    await expectDomain(
      createDeposit({ campaignId: p.id, advertiserId: adv.id, proofUrl: null }),
      "INVALID_STATUS",
    );
  });

  it("no cancela si hay un comprobante en revisión", async () => {
    const { adv, campaign } = await fundedSetup();
    await expectDomain(cancelUnfundedCampaign(campaign.id, adv.id), "PENDING_DEPOSIT");
  });
});

describe("depósitos y activación", () => {
  it("el depósito cubre el presupuesto y solo se permite uno pendiente", async () => {
    const { adv, campaign, deposit } = await fundedSetup();
    expect(deposit).toMatchObject({ status: "PENDING", amountCents: 50_000, provider: "MANUAL" });
    await expectDomain(
      createDeposit({ campaignId: campaign.id, advertiserId: adv.id, proofUrl: null }),
      "PENDING_DEPOSIT",
    );
    const other = await createUser(["ADVERTISER"]);
    await expectDomain(
      createDeposit({ campaignId: campaign.id, advertiserId: other.id, proofUrl: null }),
      "NOT_FOUND",
    );
  });

  it("confirmar registra el dinero en el escrow y activa la campaña", async () => {
    const { adv, admin, campaign, deposit } = await fundedSetup();
    const res = await confirmDeposit({
      depositId: deposit.id,
      adminId: admin.id,
      providerRef: "BAC-123",
    });
    expect(res).toMatchObject({ created: true, activated: true });
    expect(res.deposit).toMatchObject({
      status: "CONFIRMED",
      providerRef: "BAC-123",
      confirmedById: admin.id,
    });
    expect((await db.campaign.findUniqueOrThrow({ where: { id: campaign.id } })).status).toBe(
      "ACTIVE",
    );
    expect(await getBalance(accounts.campaignEscrow(campaign.id))).toBe(50_000);
    expect(await getBalance(accounts.advertiserCash(adv.id))).toBe(0);
    expect(await getBalance(accounts.external())).toBe(-50_000);
    const funding = await getFundingStatus(campaign);
    expect(funding).toMatchObject({
      fundedCents: 50_000,
      escrowCents: 50_000,
      remainingCents: 0,
      pendingDeposit: null,
    });
    expect((await getTrialBalance()).balanced).toBe(true);
  });

  it("confirmar dos veces (o en paralelo) no mueve dinero dos veces", async () => {
    const { admin, campaign, deposit } = await fundedSetup();
    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () =>
        confirmDeposit({ depositId: deposit.id, adminId: admin.id, providerRef: "BAC-999" }),
      ),
    );
    const ok = results
      .filter((r) => r.status === "fulfilled")
      .map((r) => (r as PromiseFulfilledResult<{ created: boolean }>).value);
    expect(ok).toHaveLength(5);
    expect(ok.filter((r) => r.created)).toHaveLength(1);
    expect(await getBalance(accounts.campaignEscrow(campaign.id))).toBe(50_000);
    expect(await db.ledgerTransaction.count()).toBe(2); // depósito + fondeo
    expect((await getTrialBalance()).balanced).toBe(true);
  });

  it("una misma referencia bancaria no confirma dos depósitos", async () => {
    const a = await fundedSetup();
    await confirmDeposit({ depositId: a.deposit.id, adminId: a.admin.id, providerRef: "BAC-1" });
    const adv2 = await createUser(["ADVERTISER"]);
    const c2 = await createCampaign(adv2.id, input(), "submit");
    const d2 = await createDeposit({ campaignId: c2.id, advertiserId: adv2.id, proofUrl: null });
    await expectDomain(
      confirmDeposit({ depositId: d2.id, adminId: a.admin.id, providerRef: "BAC-1" }),
      "DUPLICATE_REF",
    );
    // Nada quedó a medias: el segundo depósito sigue pendiente y sin asientos.
    expect((await db.deposit.findUniqueOrThrow({ where: { id: d2.id } })).status).toBe("PENDING");
    expect(await getBalance(accounts.campaignEscrow(c2.id))).toBe(0);
    expect((await getTrialBalance()).balanced).toBe(true);
  });

  it("rechazar deja la campaña esperando un nuevo comprobante", async () => {
    const { adv, admin, campaign, deposit } = await fundedSetup();
    await expectDomain(
      rejectDeposit({ depositId: deposit.id, adminId: admin.id, reason: "no" }),
      "INVALID_REASON",
    );
    const r = await rejectDeposit({
      depositId: deposit.id,
      adminId: admin.id,
      reason: "Monto no coincide",
    });
    expect(r).toMatchObject({ status: "FAILED", failureReason: "Monto no coincide" });
    await expectDomain(
      confirmDeposit({ depositId: deposit.id, adminId: admin.id, providerRef: "BAC-2" }),
      "INVALID_STATUS",
    );
    expect(await db.ledgerTransaction.count()).toBe(0);
    const again = await createDeposit({
      campaignId: campaign.id,
      advertiserId: adv.id,
      proofUrl: null,
    });
    expect(again.status).toBe("PENDING");
  });

  it("una campaña activa se pausa y reanuda, pero ya no se edita", async () => {
    const { adv, admin, campaign, deposit } = await fundedSetup();
    await confirmDeposit({ depositId: deposit.id, adminId: admin.id, providerRef: "BAC-3" });
    expect((await pauseCampaign(campaign.id, adv.id)).status).toBe("PAUSED");
    expect((await resumeCampaign(campaign.id, adv.id)).status).toBe("ACTIVE");
    await expectDomain(updateCampaign(campaign.id, adv.id, input(), "submit"), "NOT_EDITABLE");
    await expectDomain(cancelUnfundedCampaign(campaign.id, adv.id), "INVALID_STATUS");
  });
});
