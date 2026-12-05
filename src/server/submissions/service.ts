import { Prisma, type PrismaClient, type Submission, type SubmissionStatus } from "@prisma/client";
import { moderateClip, type ModerationModel, type ModerationReview } from "@/lib/ai/moderation";
import { audit } from "@/lib/audit";
import { briefSchema } from "@/lib/campaigns/schema";
import { db } from "@/lib/db";
import { DomainError, NotFoundError } from "@/lib/errors";
import type { TikTokClient } from "@/lib/tiktok/types";
import { canonicalVideoUrl, isShortTikTokUrl, parseTikTokVideoUrl } from "@/lib/tiktok/url";
import { getAccessToken, getActiveTikTokAccount } from "@/server/tiktok/accounts";

/**
 * Envíos de clips.
 *
 *  enviar ──▶ PENDING_AI ──(moderación IA + reglas)──▶ PENDING_REVIEW ──admin──▶ APPROVED / REJECTED
 *                                       └─ político ──▶ FLAGGED ─────────admin──▶ APPROVED* / REJECTED
 *  (*) aprobar un clip marcado como político exige que el admin lo confirme explícitamente.
 *
 * La propiedad del video se verifica con la Display API (`video.query` con el token del
 * clipero: TikTok solo devuelve videos del dueño del token). Nunca se aprueba sin un humano.
 */

export type CreateSubmissionInput = {
  clipperId: string;
  campaignId: string;
  videoUrl: string;
  disclosureConfirmed: boolean;
  /** Solo en modo mock: descripción simulada del video para probar la moderación. */
  mockCaption?: string | null;
};

export async function createSubmission(
  input: CreateSubmissionInput,
  deps: { tiktok: TikTokClient; now?: Date },
  client: PrismaClient = db,
): Promise<Submission> {
  const now = deps.now ?? new Date();
  if (input.disclosureConfirmed !== true) {
    throw new DomainError(
      "NO_DISCLOSURE",
      "Debes confirmar que activaste la etiqueta de contenido de marca en TikTok",
    );
  }
  if (isShortTikTokUrl(input.videoUrl)) {
    throw new DomainError(
      "SHORT_URL",
      "Usa el enlace completo del video (tiktok.com/@usuario/video/…). Ábrelo en el navegador y copia la dirección.",
    );
  }
  const parsed = parseTikTokVideoUrl(input.videoUrl);
  if (!parsed) {
    throw new DomainError(
      "INVALID_URL",
      "El enlace no parece un video de TikTok (tiktok.com/@usuario/video/…)",
    );
  }

  const campaign = await client.campaign.findUnique({ where: { id: input.campaignId } });
  if (!campaign) throw new NotFoundError("La campaña");
  if (campaign.status !== "ACTIVE" || now < campaign.startsAt || now > campaign.endsAt) {
    throw new DomainError(
      "CAMPAIGN_CLOSED",
      "Esta campaña no está recibiendo clips en este momento",
    );
  }

  if (campaign.confidential) {
    const app = await client.campaignApplication.findUnique({
      where: { campaignId_clipperId: { campaignId: campaign.id, clipperId: input.clipperId } },
      select: { status: true },
    });
    if (app?.status !== "APPROVED") {
      throw new DomainError(
        "NOT_ADMITTED",
        "Esta campaña es confidencial: el anunciante debe admitirte antes de que envíes clips.",
      );
    }
  }

  const account = await getActiveTikTokAccount(input.clipperId, client);
  if (!account) throw new DomainError("NO_TIKTOK", "Conecta tu cuenta de TikTok para enviar clips");
  if (account.followerCount < campaign.minFollowers) {
    throw new DomainError(
      "MIN_FOLLOWERS",
      `Esta campaña pide al menos ${campaign.minFollowers.toLocaleString("es-SV")} seguidores`,
    );
  }
  // No comparamos el @usuario de la URL: sin el scope user.info.profile no lo conocemos.
  // La propiedad la decide video.query (solo devuelve videos del dueño del token).

  const token = await getAccessToken(account, deps.tiktok, client);
  const [video] = await deps.tiktok.queryVideos(token, [parsed.videoId]);
  if (!video || video.id !== parsed.videoId) {
    throw new DomainError(
      "NOT_OWNER",
      "No encontramos ese video en tu cuenta de TikTok. Debe ser público y estar publicado desde tu cuenta conectada.",
    );
  }
  if (video.createTime > 0 && video.createTime * 1000 < campaign.startsAt.getTime()) {
    throw new DomainError(
      "TOO_OLD",
      "El video se publicó antes de que empezara la campaña. Crea un clip nuevo para esta campaña.",
    );
  }

  const caption =
    deps.tiktok.mode === "mock" && input.mockCaption?.trim()
      ? input.mockCaption.trim().slice(0, 2200)
      : [video.title, video.description].filter(Boolean).join(" — ");

  try {
    return await client.$transaction(async (tx) => {
      const submission = await tx.submission.create({
        data: {
          campaignId: campaign.id,
          clipperId: input.clipperId,
          socialAccountId: account.id,
          videoUrl: video.shareUrl || canonicalVideoUrl(parsed.username, parsed.videoId),
          externalVideoId: parsed.videoId,
          caption,
          thumbnailUrl: video.coverImageUrl,
          disclosureConfirmed: true,
          status: "PENDING_AI",
        },
      });
      await audit(
        {
          actorId: input.clipperId,
          action: "submission.create",
          entity: "Submission",
          entityId: submission.id,
          data: { campaignId: campaign.id, videoId: parsed.videoId },
        },
        tx,
      );
      return submission;
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new DomainError("DUPLICATE", "Este video ya fue enviado a esta campaña");
    }
    throw e;
  }
}

/**
 * Analiza un envío en PENDING_AI. Idempotente: si ya fue analizado no hace nada.
 * La llamada a la IA ocurre fuera de la transacción (no mantenemos filas bloqueadas
 * durante segundos); al guardar se vuelve a comprobar el estado bajo bloqueo.
 */
export async function moderateSubmission(
  submissionId: string,
  model: ModerationModel | null,
  opts: { modelName?: string | null; onError?: (e: unknown) => void } = {},
  client: PrismaClient = db,
): Promise<Submission> {
  const sub = await client.submission.findUnique({
    where: { id: submissionId },
    include: { campaign: true, snapshots: { orderBy: { capturedAt: "desc" }, take: 1 } },
  });
  if (!sub) throw new NotFoundError("El envío");
  if (sub.status !== "PENDING_AI") return sub;

  const brief = briefSchema.safeParse(sub.campaign.aiBrief);
  const review: ModerationReview = await moderateClip(
    {
      campaign: {
        title: sub.campaign.title,
        objective: sub.campaign.objective,
        description: sub.campaign.description,
        rules: sub.campaign.rules,
        hashtags: sub.campaign.hashtags,
        briefSummary: brief.success ? brief.data.summary : null,
        briefAvoid: brief.success ? brief.data.avoid : [],
      },
      video: {
        caption: sub.caption ?? "",
        title: "",
        shareUrl: sub.videoUrl,
        thumbnailUrl: sub.thumbnailUrl,
        viewCount: sub.snapshots[0]?.viewCount ?? 0,
      },
      disclosureConfirmed: sub.disclosureConfirmed,
    },
    model,
    opts,
  );

  const status: SubmissionStatus = review.political ? "FLAGGED" : "PENDING_REVIEW";
  return client.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Submission" WHERE id = ${submissionId} FOR UPDATE`;
    const current = await tx.submission.findUniqueOrThrow({ where: { id: submissionId } });
    if (current.status !== "PENDING_AI") return current;
    const updated = await tx.submission.update({
      where: { id: submissionId },
      data: { status, aiReview: review as unknown as Prisma.InputJsonValue },
    });
    await audit(
      {
        actorId: null,
        action: "submission.moderated",
        entity: "Submission",
        entityId: submissionId,
        data: { status, source: review.source, recommendation: review.recommendation },
      },
      tx,
    );
    return updated;
  });
}

async function decide(
  submissionId: string,
  adminId: string,
  fn: (sub: Submission & { campaign: { status: string } }) => Prisma.SubmissionUpdateInput,
  action: string,
  client: PrismaClient,
): Promise<Submission> {
  return client.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Submission" WHERE id = ${submissionId} FOR UPDATE`;
    const sub = await tx.submission.findUnique({
      where: { id: submissionId },
      include: { campaign: { select: { status: true } } },
    });
    if (!sub) throw new NotFoundError("El envío");
    const data = fn(sub);
    const updated = await tx.submission.update({
      where: { id: submissionId },
      data: { ...data, reviewer: { connect: { id: adminId } }, reviewedAt: new Date() },
    });
    await audit(
      {
        actorId: adminId,
        action,
        entity: "Submission",
        entityId: submissionId,
        data: { from: sub.status, to: updated.status, reason: updated.rejectionReason },
      },
      tx,
    );
    return updated;
  });
}

export function approveSubmission(
  input: { submissionId: string; adminId: string; overridePolitical?: boolean },
  client: PrismaClient = db,
) {
  return decide(
    input.submissionId,
    input.adminId,
    (sub) => {
      if (sub.status !== "PENDING_REVIEW" && sub.status !== "FLAGGED") {
        throw new DomainError("INVALID_STATUS", "Este clip no está esperando revisión");
      }
      if (sub.status === "FLAGGED" && !input.overridePolitical) {
        throw new DomainError(
          "FLAGGED",
          "Este clip fue marcado como posible contenido político. Confirma que lo revisaste y no lo es.",
        );
      }
      if (sub.campaign.status !== "ACTIVE" && sub.campaign.status !== "PAUSED") {
        throw new DomainError("CAMPAIGN_CLOSED", "La campaña ya no está activa");
      }
      return { status: "APPROVED", rejectionReason: null };
    },
    "submission.approve",
    client,
  );
}

export function rejectSubmission(
  input: { submissionId: string; adminId: string; reason: string },
  client: PrismaClient = db,
) {
  const reason = input.reason.trim();
  if (reason.length < 5 || reason.length > 500) {
    throw new DomainError("INVALID_REASON", "Explica el motivo del rechazo (5–500 caracteres)");
  }
  return decide(
    input.submissionId,
    input.adminId,
    (sub) => {
      if (!["PENDING_AI", "PENDING_REVIEW", "FLAGGED"].includes(sub.status)) {
        throw new DomainError("INVALID_STATUS", "Este clip ya fue revisado");
      }
      return { status: "REJECTED", rejectionReason: reason };
    },
    "submission.reject",
    client,
  );
}

/**
 * Devuelve un envío a PENDING_AI para volver a analizarlo (p. ej. la IA no estaba
 * disponible). No toca envíos ya decididos.
 */
export async function requeueForModeration(
  input: { submissionId: string; adminId: string },
  client: PrismaClient = db,
): Promise<Submission> {
  return client.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Submission" WHERE id = ${input.submissionId} FOR UPDATE`;
    const sub = await tx.submission.findUnique({ where: { id: input.submissionId } });
    if (!sub) throw new NotFoundError("El envío");
    if (!["PENDING_AI", "PENDING_REVIEW", "FLAGGED"].includes(sub.status)) {
      throw new DomainError("INVALID_STATUS", "Este clip ya fue revisado");
    }
    if (sub.status === "PENDING_AI") return sub;
    const updated = await tx.submission.update({
      where: { id: sub.id },
      data: { status: "PENDING_AI", aiReview: Prisma.DbNull },
    });
    await audit(
      {
        actorId: input.adminId,
        action: "submission.requeue",
        entity: "Submission",
        entityId: sub.id,
        data: { from: sub.status },
      },
      tx,
    );
    return updated;
  });
}
