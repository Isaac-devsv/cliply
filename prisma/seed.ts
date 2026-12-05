/**
 * Datos de demostración: 2 anunciantes (con información fiscal), 10 cliperos, 4 campañas
 * fondeadas (una confidencial con postulaciones), clips en varios estados, 10 días de
 * snapshots, ganancias (retenidas y liberadas), un retiro pagado, uno pendiente, una alerta
 * de fraude y 3 solicitudes de beta pendientes (una de campaña electoral).
 *
 * Todo pasa por los servicios reales (ledger incluido), así que el balance de
 * comprobación queda en 0. Uso:  pnpm db:seed            (solo si la base está vacía)
 *                               pnpm db:seed --reset    (BORRA todo; nunca en producción)
 */
import { campaignInputSchema } from "@/lib/campaigns/schema";
import { addDays, todayLocalInput, toLocalDateInput } from "@/lib/dates";
import { db } from "@/lib/db";
import { getTrialBalance } from "@/lib/ledger";
import { createMockTikTokClient } from "@/lib/tiktok/mock";
import type { TikTokClient } from "@/lib/tiktok/types";
import { canonicalVideoUrl, makeVideoId } from "@/lib/tiktok/url";
import { createCampaign } from "@/server/campaigns/service";
import { applyToCampaign, decideApplication } from "@/server/campaigns/applications";
import { saveFiscalInfo } from "@/server/advertiser/fiscal";
import { submitAccessRequest } from "@/server/access/service";
import { accessRequestSchema } from "@/lib/access/schema";
import { confirmDeposit, createDeposit } from "@/server/deposits/service";
import { captureSnapshots, processAllEarnings, releaseDue } from "@/server/earnings/service";
import {
  createPayoutRequest,
  markPayoutProcessing,
  payPayout,
  savePayoutMethod,
} from "@/server/payouts/service";
import {
  approveSubmission,
  createSubmission,
  moderateSubmission,
  rejectSubmission,
} from "@/server/submissions/service";
import { connectMockAccount } from "@/server/tiktok/accounts";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = new Date();
const START = new Date(NOW.getTime() - 10 * DAY);

if (process.env.NODE_ENV === "production") {
  console.error("El seed de demostración no se ejecuta en producción.");
  process.exit(1);
}

// ─── TikTok simulado con curvas de vistas controladas ─────────────

type Curve = { createdAt: number; ceiling: number; likeRate: number; spikeAt?: number };
const curves = new Map<string, Curve>();
let clock = NOW.getTime();

function viewsAt(c: Curve, t: number) {
  const h = Math.max(0, (t - c.createdAt) / HOUR);
  let v = Math.floor(c.ceiling * (1 - Math.exp(-h / 60)));
  if (c.spikeAt && t >= c.spikeAt) v += 1_200_000; // salto sospechoso (para la demo de fraude)
  return v;
}

const base = createMockTikTokClient();
const tiktok: TikTokClient = {
  ...base,
  async queryVideos(_token, ids) {
    return ids.flatMap((id) => {
      const c = curves.get(id);
      if (!c) return [];
      const views = viewsAt(c, clock);
      return [
        {
          id,
          createTime: Math.floor(c.createdAt / 1000),
          title: "",
          description: "Clip de la campaña #publicidad",
          coverImageUrl: null,
          shareUrl: "",
          viewCount: views,
          likeCount: Math.floor(views * c.likeRate),
        },
      ];
    });
  },
};

// ─── Datos ───────────────────────────────────────────────────────

const ADVERTISERS = [
  {
    email: "anunciante@cliply.local",
    name: "Ana Pérez",
    company: "Podcast Cuscatleco",
    vertical: "PODCASTER" as const,
  },
  {
    email: "marca@demo.cliply.local",
    name: "Roberto Martínez",
    company: "Café Volcán",
    vertical: "BRAND" as const,
  },
];

const CLIPPERS = [
  ["clipero@cliply.local", "Isaac Hernández", "isaac.clips", 27_500],
  ["lupita@demo.cliply.local", "Lupita Romero", "lupitaclipea", 48_200],
  ["kevin@demo.cliply.local", "Kevin Alvarado", "kevinedits.sv", 15_900],
  ["sofia@demo.cliply.local", "Sofía Guzmán", "sofi.cortes", 61_300],
  ["diego@demo.cliply.local", "Diego Flores", "diegoclipssv", 9_800],
  ["mariela@demo.cliply.local", "Mariela Castro", "marielaenclips", 33_400],
  ["jose@demo.cliply.local", "José Rivas", "joserivas.tv", 21_700],
  ["andrea@demo.cliply.local", "Andrea Molina", "andreamolina.clips", 12_600],
  ["carlos@demo.cliply.local", "Carlos Méndez", "carlitos.viral", 74_900],
  ["valeria@demo.cliply.local", "Valeria Portillo", "valeportillo", 5_400],
] as const;

const CAMPAIGNS = [
  {
    adv: 0,
    title: "Clips del Podcast Cuscatleco",
    objective: "Llevar nuevos oyentes al episodio semanal",
    description:
      "Podcast semanal de negocios y emprendimiento en El Salvador. Busca los momentos más reveladores de cada entrevista.",
    vertical: "PODCASTER" as const,
    hashtags: ["#podcast", "#emprendimiento", "#elsalvador"],
    budgetCents: 60_000,
    cpmCents: 300,
    perClipCapCents: 15_000,
  },
  {
    adv: 1,
    title: "Café Volcán: mañanas con sabor",
    objective: "Dar a conocer el nuevo café de altura en redes",
    description:
      "Café de altura cultivado en el volcán de Santa Ana. Muestra el ritual de la mañana y el origen del grano.",
    vertical: "BRAND" as const,
    hashtags: ["#cafe", "#cafesalvadoreño", "#hechoenelsalvador"],
    budgetCents: 40_000,
    cpmCents: 400,
    perClipCapCents: 10_000,
  },
  {
    adv: 1,
    title: "Festival Volcán Fest 2027",
    objective: "Vender entradas anticipadas para el festival",
    description:
      "Festival de música y gastronomía. Usa los videos de la edición anterior para generar expectativa.",
    vertical: "EVENT" as const,
    hashtags: ["#volcanfest", "#festival", "#musica"],
    budgetCents: 25_000,
    cpmCents: 250,
    perClipCapCents: 8_000,
  },
  {
    adv: 0,
    title: "Cuscatleco Live: gira 2027",
    objective: "Anunciar la gira en vivo del podcast antes del anuncio oficial",
    description:
      "Gira de grabaciones en vivo por San Salvador, Santa Ana y San Miguel. El anuncio es confidencial hasta el lanzamiento: usa el material con el logo de la gira.",
    vertical: "PODCASTER" as const,
    hashtags: ["#cuscatlecolive", "#podcast"],
    budgetCents: 30_000,
    cpmCents: 350,
    perClipCapCents: 9_000,
    confidential: {
      publicTitle: "Anuncio sorpresa de un podcast salvadoreño",
      publicBrief:
        "Buscamos cliperos de humor y entretenimiento para un anuncio que aún es secreto. Te compartimos el material y la marca al admitirte.",
    },
  },
];

/** Campaña confidencial (índice 3): [clipero, estado de su postulación]. */
const APPLICATIONS: [number, "APPROVED" | "PENDING" | "REJECTED"][] = [
  [3, "APPROVED"],
  [8, "APPROVED"],
  [5, "PENDING"],
  [6, "PENDING"],
  [9, "REJECTED"],
];

const NICHES_BY_CLIPPER = [
  ["Podcast", "Humor", "Emprendimiento"],
  ["Comida", "Lifestyle"],
  ["Gaming", "Clips de stream"],
  ["Humor", "Reacciones", "Farándula"],
  ["Fútbol", "Deportes"],
  ["Música", "Baile"],
  ["Noticias", "Educación"],
  ["Moda y outfits", "Belleza"],
  ["Humor", "Música urbana"],
  ["Viajes", "Comida"],
];

/** Solicitudes de la beta que esperan revisión (formulario de /beta). */
const BETA_REQUESTS = [
  {
    email: "nuevo.clipero@demo.cliply.local",
    role: "CLIPPER",
    name: "Fernando López",
    niches: ["Gaming", "Humor"],
    tiktokHandle: "@fercortes.sv",
    socials: { instagram: "fercortes" },
    birthDay: "14",
    birthMonth: "3",
    birthYear: "2001",
    birthCountry: "SV",
    acceptTerms: true,
  },
  {
    email: "tienda@demo.cliply.local",
    role: "ADVERTISER",
    name: "Gabriela Ruiz",
    vertical: "BRAND",
    companyName: "Tienda Maquilishuat",
    sector: "Moda y accesorios",
    pitch: "Ropa hecha en El Salvador para jóvenes",
    socials: { instagram: "maquilishuat.sv" },
    acceptTerms: true,
  },
  {
    email: "partido@demo.cliply.local",
    role: "ADVERTISER",
    name: "Equipo de campaña",
    vertical: "POLITICAL",
    companyName: "Candidatura municipal (demo)",
    sector: "Política",
    socials: {},
    acceptTerms: true,
  },
];

/** [clipero, campaña, días después del inicio, vistas máximas, estado final] */
const CLIPS: [number, number, number, number, "approved" | "pending" | "rejected" | "spike"][] = [
  [0, 0, 1, 26_000, "approved"],
  [1, 0, 0.5, 52_000, "approved"],
  [3, 0, 2, 38_000, "approved"],
  [8, 0, 3, 90_000, "approved"],
  [5, 0, 6, 0, "pending"],
  [1, 1, 1, 31_000, "approved"],
  [2, 1, 2, 12_000, "approved"],
  [6, 1, 4, 18_000, "approved"],
  [9, 1, 5, 0, "rejected"],
  [3, 2, 2, 22_000, "approved"],
  [7, 2, 3, 9_000, "approved"],
  [4, 2, 4, 15_000, "spike"],
  [8, 2, 7, 0, "pending"],
  [3, 3, 2, 19_000, "approved"],
  [8, 3, 3, 27_000, "approved"],
];

// ─── Ejecución ───────────────────────────────────────────────────

async function reset() {
  await db.$executeRawUnsafe(`TRUNCATE TABLE
    "LedgerEntry", "LedgerTransaction", "LedgerAccount",
    "FraudFlag", "Earning", "ViewSnapshot", "Submission", "Deposit", "Payout",
    "CampaignApplication", "AccessRequest",
    "Campaign", "SocialAccount", "ClipperProfile", "AdvertiserProfile",
    "AuditLog", "Session", "Account", "VerificationToken", "User", "RateLimitBucket", "StoredFile"
    RESTART IDENTITY CASCADE`);
}

async function main() {
  const wantsReset = process.argv.includes("--reset");
  if ((await db.user.count()) > 0) {
    if (!wantsReset) {
      console.error("La base ya tiene datos. Usa `pnpm db:seed --reset` para borrarla y sembrar.");
      process.exit(1);
    }
    await reset();
  }

  const admin = await db.user.create({
    data: {
      email: "admin@cliply.local",
      name: "Admin Cliply",
      roles: ["ADMIN"],
      onboardedAt: START,
    },
  });

  const advertisers = [];
  for (const a of ADVERTISERS) {
    advertisers.push(
      await db.user.create({
        data: {
          email: a.email,
          name: a.name,
          roles: ["ADVERTISER"],
          onboardedAt: START,
          createdAt: new Date(START.getTime() - 5 * DAY),
          advertiserProfile: { create: { companyName: a.company, vertical: a.vertical } },
        },
      }),
    );
    await saveFiscalInfo(advertisers.at(-1)!.id, {
      personType: "COMPANY",
      legalName: `${a.company}, S.A. de C.V.`,
      incorporationCountry: "SV",
      taxIdType: "NIT",
      taxIdNumber: "0614-010190-101-1",
      nrc: "123456-7",
      repName: a.name,
      repDocType: "DUI",
      repDocNumber: "00000000-0",
      repPosition: "Representante legal",
      country: "SV",
      department: "San Salvador",
      city: "San Salvador",
      street: "Colonia Escalón, calle demo 123",
      email: a.email,
      phone: "+503 2200-0000",
      postalCode: undefined,
    });
  }

  const clippers = [];
  for (const [i, [email, name, handle, followers]] of CLIPPERS.entries()) {
    const u = await db.user.create({
      data: {
        email,
        name,
        roles: ["CLIPPER"],
        onboardedAt: START,
        createdAt: new Date(START.getTime() - 3 * DAY),
        clipperProfile: {
          create: {
            niches: NICHES_BY_CLIPPER[i] ?? [],
            tiktokHandle: handle,
            birthDate: new Date(Date.UTC(1995 + (i % 8), i % 12, 10 + i)),
            birthCountry: "SV",
          },
        },
      },
    });
    const acc = await connectMockAccount(u.id);
    await db.socialAccount.update({
      where: { id: acc.id },
      data: { username: handle, followerCount: followers },
    });
    clippers.push(u);
  }

  const campaigns = [];
  for (const c of CAMPAIGNS) {
    const adv = advertisers[c.adv]!;
    const input = campaignInputSchema("submit").parse({
      title: c.title,
      objective: c.objective,
      description: c.description,
      vertical: c.vertical,
      rules: "Clip original, de 15 a 60 segundos, con la etiqueta de contenido de marca activada.",
      sourceAssets: ["https://drive.google.com/drive/folders/demo-material"],
      hashtags: c.hashtags,
      budgetCents: c.budgetCents,
      cpmCents: c.cpmCents,
      perClipCapCents: c.perClipCapCents,
      minFollowers: 0,
      startDate: todayLocalInput(),
      endDate: toLocalDateInput(addDays(NOW, 25)),
      notPoliticalDeclaration: true,
      aiBrief: null,
      confidential: "confidential" in c,
      publicTitle: "confidential" in c && c.confidential ? c.confidential.publicTitle : "",
      publicBrief: "confidential" in c && c.confidential ? c.confidential.publicBrief : "",
    });
    const created = await createCampaign(adv.id, input, "submit");
    const dep = await createDeposit({
      campaignId: created.id,
      advertiserId: adv.id,
      proofUrl: null,
    });
    await confirmDeposit({
      depositId: dep.id,
      adminId: admin.id,
      providerRef: `TRF-DEMO-${campaigns.length + 1}`,
    });
    campaigns.push(
      await db.campaign.update({
        where: { id: created.id },
        data: { startsAt: new Date(START.getTime() - HOUR), createdAt: START },
      }),
    );
  }

  // Postulaciones a la campaña confidencial.
  const secret = campaigns[3]!;
  for (const [ci, status] of APPLICATIONS) {
    const app = await applyToCampaign({
      campaignId: secret.id,
      clipperId: clippers[ci]!.id,
      message: "Me encanta el podcast; hago clips de humor con buen alcance.",
    });
    if (status !== "PENDING") {
      await decideApplication({
        applicationId: app.id,
        advertiserId: secret.advertiserId,
        decision: status,
      });
    }
  }

  // Envíos (el video se "publica" X días después del inicio de la campaña).
  const approved: string[] = [];
  for (const [ci, ki, day, ceiling, state] of CLIPS) {
    const clipper = clippers[ci]!;
    const campaign = campaigns[ki]!;
    const createdAt = START.getTime() + day * DAY;
    const videoId = makeVideoId(createdAt / 1000, ci * 1000 + ki);
    curves.set(videoId, {
      createdAt,
      ceiling: Math.max(ceiling, 1500),
      likeRate: state === "spike" ? 0.004 : 0.07,
      spikeAt: state === "spike" ? NOW.getTime() - 2 * DAY : undefined,
    });
    const account = await db.socialAccount.findFirstOrThrow({ where: { clipperId: clipper.id } });
    const sub = await createSubmission(
      {
        clipperId: clipper.id,
        campaignId: campaign.id,
        videoUrl: canonicalVideoUrl(account.username, videoId),
        disclosureConfirmed: true,
      },
      { tiktok },
    );
    await db.submission.update({
      where: { id: sub.id },
      data: { submittedAt: new Date(createdAt + 2 * HOUR) },
    });
    await moderateSubmission(sub.id, null);
    if (state === "rejected") {
      await rejectSubmission({
        submissionId: sub.id,
        adminId: admin.id,
        reason: "El clip no muestra el producto ni usa el material de la campaña.",
      });
    } else if (state !== "pending") {
      await approveSubmission({ submissionId: sub.id, adminId: admin.id });
      approved.push(sub.id);
    }
  }

  // 10 días de mediciones cada 12 h: snapshots → ganancias (con su fecha real).
  for (let t = START.getTime() + 12 * HOUR; t <= NOW.getTime(); t += 12 * HOUR) {
    clock = t;
    const at = new Date(t);
    await captureSnapshots({ tiktok, now: at, minIntervalHours: 6 });
    await processAllEarnings({ now: at, holdDays: 7 });
    await db.earning.updateMany({ where: { createdAt: { gt: at } }, data: { createdAt: at } });
  }
  clock = NOW.getTime();
  const released = await releaseDue({ now: NOW });

  // Retiros: uno pagado (Lupita) y uno en proceso (Sofía).
  for (const [i, pay] of [
    [1, true],
    [3, false],
  ] as const) {
    const c = clippers[i]!;
    await savePayoutMethod(c.id, {
      method: "MOBILE_WALLET",
      provider: "Billetera de prueba",
      accountHolder: c.name ?? "Clipero",
      phone: `7000000${i}`,
    });
    try {
      const p = await createPayoutRequest({ clipperId: c.id, amountCents: 2_000, minCents: 2_000 });
      if (pay) {
        await markPayoutProcessing({ payoutId: p.id, adminId: admin.id });
        await payPayout({ payoutId: p.id, adminId: admin.id, reference: "DEMO-0001" });
      }
    } catch (e) {
      console.warn(`No se pudo crear el retiro de demo para ${c.email}:`, (e as Error).message);
    }
  }

  // Solicitudes de beta pendientes (se revisan en Admin → Solicitudes).
  for (const r of BETA_REQUESTS) {
    await submitAccessRequest(accessRequestSchema().parse(r), {
      betaMode: true,
      adminEmails: ["admin@cliply.local"],
    });
  }

  const tb = await getTrialBalance();
  const counts = {
    usuarios: await db.user.count(),
    campañas: await db.campaign.count(),
    postulaciones: await db.campaignApplication.count(),
    solicitudesBeta: await db.accessRequest.count(),
    clips: await db.submission.count(),
    snapshots: await db.viewSnapshot.count(),
    ganancias: await db.earning.count(),
    alertasFraude: await db.fraudFlag.count(),
    liberadas: released,
  };
  console.log("Seed listo:", counts);
  console.log(`Balance de comprobación: ${tb.balanced ? "OK" : "DESCUADRADO"} (${tb.totalCents})`);
  if (!tb.balanced) process.exit(1);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
