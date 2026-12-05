import type { CampaignStatus, Conversation, Message, PrismaClient } from "@prisma/client";
import { audit } from "@/lib/audit";
import { CONFIDENTIAL_ADVERTISER_LABEL, publicCampaignView } from "@/lib/campaigns/confidential";
import { normalizeGifUrl } from "@/lib/chat/gif";
import { db } from "@/lib/db";
import { DomainError, NotFoundError } from "@/lib/errors";
import {
  advertiserCanStart,
  CHAT_CAMPAIGN_STATUSES,
  clipperCanMessage,
  messagePreview,
  normalizeMessageBody,
} from "@/lib/messages/rules";

/** Lado de la conversación desde el que se mira (un usuario puede tener los dos roles). */
export type ChatSide = "ADVERTISER" | "CLIPPER";

const MESSAGES_PAGE = 200;

/** Lugar del usuario en una conversación (define qué marca de lectura es suya). */
type Slot = "advertiser" | "clipper" | "peer";

const READ_FIELD = {
  advertiser: "advertiserLastReadAt",
  clipper: "clipperLastReadAt",
  peer: "peerLastReadAt",
} as const;

/** Clave única del par en las conversaciones directas (ids ordenados como en Postgres "C"). */
export function directPair(a: string, b: string) {
  const [low, high] = a < b ? [a, b] : [b, a];
  return { clipperId: low, peerId: high, directKey: `${low}:${high}` };
}

async function applicationStatusOf(campaignId: string, clipperId: string, client: PrismaClient) {
  const app = await client.campaignApplication.findUnique({
    where: { campaignId_clipperId: { campaignId, clipperId } },
    select: { status: true },
  });
  return app?.status ?? null;
}

/**
 * Abre (o reutiliza) la conversación de una campaña. El clipero la abre con el anunciante;
 * el anunciante la abre con un clipero que participó en su campaña.
 */
export async function startConversation(
  input:
    | { side: "CLIPPER"; actorId: string; campaignId: string }
    | { side: "ADVERTISER"; actorId: string; campaignId: string; clipperId: string },
  client: PrismaClient = db,
): Promise<Conversation> {
  const campaign = await client.campaign.findUnique({
    where: { id: input.campaignId },
    select: { id: true, advertiserId: true, status: true, confidential: true },
  });
  if (!campaign) throw new NotFoundError("La campaña");

  let clipperId: string;
  if (input.side === "CLIPPER") {
    if (!CHAT_CAMPAIGN_STATUSES.includes(campaign.status)) throw new NotFoundError("La campaña");
    if (campaign.advertiserId === input.actorId) {
      throw new DomainError("OWN_CAMPAIGN", "No puedes escribirte en tu propia campaña");
    }
    const applicationStatus = campaign.confidential
      ? await applicationStatusOf(campaign.id, input.actorId, client)
      : null;
    const allowed = clipperCanMessage({
      campaignStatus: campaign.status,
      confidential: campaign.confidential,
      applicationStatus,
    });
    if (!allowed) {
      throw new DomainError(
        "CHAT_NOT_ALLOWED",
        applicationStatus === "REJECTED"
          ? "El anunciante no te admitió en esta campaña"
          : "Postúlate a la campaña para poder escribirle al anunciante",
      );
    }
    clipperId = input.actorId;
  } else {
    // Mismo error si la campaña no es suya: no revela campañas ajenas.
    if (campaign.advertiserId !== input.actorId) throw new NotFoundError("La campaña");
    if (input.clipperId === input.actorId) {
      throw new DomainError("OWN_CAMPAIGN", "No puedes escribirte a ti mismo");
    }
    const [submission, application] = await Promise.all([
      client.submission.findFirst({
        where: { campaignId: campaign.id, clipperId: input.clipperId },
        select: { id: true },
      }),
      client.campaignApplication.findUnique({
        where: { campaignId_clipperId: { campaignId: campaign.id, clipperId: input.clipperId } },
        select: { id: true },
      }),
    ]);
    if (!advertiserCanStart({ hasSubmission: !!submission, hasApplication: !!application })) {
      throw new DomainError(
        "CHAT_NOT_ALLOWED",
        "Solo puedes escribir a cliperos que enviaron clips o se postularon a tu campaña",
      );
    }
    clipperId = input.clipperId;
  }

  const existing = await client.conversation.findUnique({
    where: { campaignId_clipperId: { campaignId: campaign.id, clipperId } },
  });
  if (existing) return existing;
  try {
    return await client.$transaction(async (tx) => {
      const created = await tx.conversation.create({
        data: { campaignId: campaign.id, advertiserId: campaign.advertiserId, clipperId },
      });
      await audit(
        {
          actorId: input.actorId,
          action: "conversation.create",
          entity: "Conversation",
          entityId: created.id,
          data: { campaignId: campaign.id },
        },
        tx,
      );
      return created;
    });
  } catch (e) {
    // Carrera: el otro lado la creó al mismo tiempo.
    const again = await client.conversation.findUnique({
      where: { campaignId_clipperId: { campaignId: campaign.id, clipperId } },
    });
    if (again) return again;
    throw e;
  }
}

/**
 * Abre (o reutiliza) la conversación directa entre dos cliperos, desde el perfil público.
 * Solo con cliperos visibles en el ranking (o con quienes ya existe la conversación).
 */
export async function startDirectConversation(
  input: { actorId: string; targetId: string },
  client: PrismaClient = db,
): Promise<Conversation> {
  if (input.actorId === input.targetId) {
    throw new DomainError("OWN_PROFILE", "No puedes escribirte a ti mismo");
  }
  const pair = directPair(input.actorId, input.targetId);
  const existing = await client.conversation.findUnique({ where: { directKey: pair.directKey } });
  if (existing) return existing;
  const target = await client.user.findUnique({
    where: { id: input.targetId },
    select: { roles: true, showInRanking: true },
  });
  if (!target || !target.roles.includes("CLIPPER") || !target.showInRanking) {
    throw new NotFoundError("El clipero");
  }
  try {
    return await client.$transaction(async (tx) => {
      const created = await tx.conversation.create({ data: { kind: "DIRECT", ...pair } });
      await audit(
        {
          actorId: input.actorId,
          action: "conversation.create",
          entity: "Conversation",
          entityId: created.id,
          data: { kind: "DIRECT" },
        },
        tx,
      );
      return created;
    });
  } catch (e) {
    const again = await client.conversation.findUnique({ where: { directKey: pair.directKey } });
    if (again) return again;
    throw e;
  }
}

function slotOf(
  conv: { advertiserId: string | null; clipperId: string; peerId: string | null },
  userId: string,
  side: ChatSide,
): Slot | null {
  if (side === "ADVERTISER") return conv.advertiserId === userId ? "advertiser" : null;
  if (conv.clipperId === userId) return "clipper";
  if (conv.peerId === userId) return "peer";
  return null;
}

/** Busca la conversación y verifica que el usuario participe en ella desde ese lado. */
async function participantConversation(
  conversationId: string,
  userId: string,
  side: ChatSide,
  client: PrismaClient,
) {
  const conv = await client.conversation.findUnique({
    where: { id: conversationId },
    include: { campaign: { select: { status: true, confidential: true } } },
  });
  const slot = conv ? slotOf(conv, userId, side) : null;
  if (!conv || !slot) throw new NotFoundError("La conversación");
  return { conv, slot };
}

/** ¿El clipero aún puede escribir en esta conversación de campaña? */
async function clipperStillAllowed(
  conv: {
    campaignId: string | null;
    clipperId: string;
    campaign: { status: CampaignStatus; confidential: boolean } | null;
  },
  client: PrismaClient,
) {
  if (!conv.campaign || !conv.campaignId) return true;
  const applicationStatus = conv.campaign.confidential
    ? await applicationStatusOf(conv.campaignId, conv.clipperId, client)
    : null;
  return {
    allowed: clipperCanMessage({
      campaignStatus: conv.campaign.status,
      confidential: conv.campaign.confidential,
      applicationStatus,
    }),
    applicationStatus,
  };
}

export async function sendMessage(
  input: {
    conversationId: string;
    senderId: string;
    side: ChatSide;
    body: string;
    gifUrl?: string | null;
    now?: Date;
  },
  client: PrismaClient = db,
): Promise<Message> {
  const gifUrl = input.gifUrl ? normalizeGifUrl(input.gifUrl) : null;
  if (input.gifUrl && !gifUrl) throw new DomainError("INVALID_GIF", "Ese GIF no es válido");
  const body = input.body.trim() || !gifUrl ? normalizeMessageBody(input.body) : "";
  if (body === null)
    throw new DomainError("INVALID_MESSAGE", "Escribe un mensaje de hasta 2,000 caracteres");
  const { conv, slot } = await participantConversation(
    input.conversationId,
    input.senderId,
    input.side,
    client,
  );
  if (conv.kind === "CAMPAIGN" && slot === "clipper") {
    const check = await clipperStillAllowed(conv, client);
    if (check !== true && !check.allowed) {
      throw new DomainError("CHAT_CLOSED", "Ya no puedes escribir en esta conversación");
    }
  }
  const now = input.now ?? new Date();
  return client.$transaction(async (tx) => {
    const msg = await tx.message.create({
      data: { conversationId: conv.id, senderId: input.senderId, body, gifUrl, createdAt: now },
    });
    await tx.conversation.update({
      where: { id: conv.id },
      data: { lastMessageAt: now, [READ_FIELD[slot]]: now },
    });
    return msg;
  });
}

export async function markConversationRead(
  conversationId: string,
  userId: string,
  side: ChatSide,
  client: PrismaClient = db,
  now: Date = new Date(),
) {
  const { slot } = await participantConversation(conversationId, userId, side, client);
  await client.conversation.update({
    where: { id: conversationId },
    data: { [READ_FIELD[slot]]: now },
  });
}

/** Mensajes sin leer por conversación (los que mandó el otro lado después de la última lectura). */
async function unreadByConversation(userId: string, side: ChatSide, client: PrismaClient) {
  const rows =
    side === "ADVERTISER"
      ? await client.$queryRaw<{ id: string; unread: number }[]>`
          SELECT c."id", COUNT(m."id")::int AS "unread"
          FROM "Conversation" c
          JOIN "Message" m ON m."conversationId" = c."id"
           AND m."senderId" <> ${userId}
           AND m."createdAt" > COALESCE(c."advertiserLastReadAt", to_timestamp(0))
          WHERE c."advertiserId" = ${userId}
          GROUP BY c."id"`
      : await client.$queryRaw<{ id: string; unread: number }[]>`
          SELECT c."id", COUNT(m."id")::int AS "unread"
          FROM "Conversation" c
          JOIN "Message" m ON m."conversationId" = c."id"
           AND m."senderId" <> ${userId}
           AND m."createdAt" > COALESCE(
             CASE WHEN c."clipperId" = ${userId} THEN c."clipperLastReadAt" ELSE c."peerLastReadAt" END,
             to_timestamp(0))
          WHERE c."clipperId" = ${userId} OR c."peerId" = ${userId}
          GROUP BY c."id"`;
  return new Map(rows.map((r) => [r.id, Number(r.unread)]));
}

export async function unreadMessagesCount(
  userId: string,
  side: ChatSide,
  client: PrismaClient = db,
): Promise<number> {
  const map = await unreadByConversation(userId, side, client);
  let total = 0;
  for (const n of map.values()) total += n;
  return total;
}

const campaignSelect = {
  id: true,
  title: true,
  objective: true,
  confidential: true,
  publicTitle: true,
  publicBrief: true,
  status: true,
  advertiser: { select: { image: true, advertiserProfile: { select: { companyName: true } } } },
} as const;

const clipperSelect = {
  id: true,
  name: true,
  image: true,
  publicCode: true,
  clipperProfile: {
    select: {
      socialAccounts: {
        where: { platform: "TIKTOK" as const, status: "ACTIVE" as const },
        orderBy: { connectedAt: "desc" as const },
        take: 1,
        select: { username: true },
      },
    },
  },
} as const;

type CampaignRow = {
  id: string;
  title: string;
  objective: string;
  confidential: boolean;
  publicTitle: string | null;
  publicBrief: string | null;
  advertiser: { image: string | null; advertiserProfile: { companyName: string } | null };
};
type ClipperRow = {
  id: string;
  name: string | null;
  image: string | null;
  publicCode: string;
  clipperProfile: { socialAccounts: { username: string }[] } | null;
};

function clipperLabel(clipper: ClipperRow) {
  const tiktok = clipper.clipperProfile?.socialAccounts[0]?.username;
  return { tiktok, name: clipper.name ?? clipper.publicCode };
}

type ConvRow = {
  kind: "CAMPAIGN" | "DIRECT";
  clipperId: string;
  campaign: CampaignRow | null;
  clipper: ClipperRow;
  peer: ClipperRow | null;
};

/**
 * Nombre, detalle y campaña que ve cada participante (nunca correos; respeta las campañas
 * confidenciales). En las directas, el otro clipero con su @ de TikTok y código.
 */
function counterpart(
  conv: ConvRow,
  slot: Slot,
  admitted: boolean,
): { name: string; image: string | null; detail: string | null; campaignTitle: string | null } {
  if (conv.kind === "DIRECT") {
    const other = slot === "clipper" ? conv.peer : conv.clipper;
    if (!other) return { name: "Clipero", image: null, detail: null, campaignTitle: null };
    const { tiktok, name } = clipperLabel(other);
    return {
      name: tiktok ? `@${tiktok}` : name,
      image: other.image,
      detail: `Clipero · ${other.publicCode}`,
      campaignTitle: null,
    };
  }
  const campaign = conv.campaign!;
  if (slot === "clipper") {
    const hidden = campaign.confidential && !admitted;
    return {
      name: hidden
        ? CONFIDENTIAL_ADVERTISER_LABEL
        : (campaign.advertiser.advertiserProfile?.companyName ?? "Anunciante"),
      image: hidden ? null : campaign.advertiser.image,
      detail: "Anunciante",
      campaignTitle: hidden ? publicCampaignView(campaign).title : campaign.title,
    };
  }
  const { tiktok, name } = clipperLabel(conv.clipper);
  return {
    name,
    image: conv.clipper.image,
    detail: tiktok ? `@${tiktok} · ${conv.clipper.publicCode}` : conv.clipper.publicCode,
    campaignTitle: campaign.title,
  };
}

/** Campañas confidenciales en las que el clipero ya fue admitido. */
async function admittedCampaignIds(clipperId: string, campaignIds: string[], client: PrismaClient) {
  if (campaignIds.length === 0) return new Set<string>();
  const apps = await client.campaignApplication.findMany({
    where: { clipperId, campaignId: { in: campaignIds }, status: "APPROVED" },
    select: { campaignId: true },
  });
  return new Set(apps.map((a) => a.campaignId));
}

const convInclude = {
  campaign: { select: campaignSelect },
  clipper: { select: clipperSelect },
  peer: { select: clipperSelect },
} as const;

export async function listConversations(userId: string, side: ChatSide, client: PrismaClient = db) {
  const [convs, unread] = await Promise.all([
    client.conversation.findMany({
      where:
        side === "ADVERTISER"
          ? { advertiserId: userId }
          : { OR: [{ clipperId: userId }, { peerId: userId }] },
      orderBy: { lastMessageAt: "desc" },
      take: 100,
      include: {
        ...convInclude,
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { body: true, gifUrl: true, senderId: true, createdAt: true },
        },
      },
    }),
    unreadByConversation(userId, side, client),
  ]);
  const admitted =
    side === "CLIPPER"
      ? await admittedCampaignIds(
          userId,
          convs.filter((c) => c.campaign?.confidential).map((c) => c.campaignId!),
          client,
        )
      : new Set<string>();
  return convs.map((c) => {
    const last = c.messages[0];
    const slot = slotOf(c, userId, side)!;
    return {
      id: c.id,
      kind: c.kind,
      ...counterpart(c, slot, !!c.campaignId && admitted.has(c.campaignId)),
      lastMessage: last
        ? { preview: last.body ? messagePreview(last.body) : "GIF", mine: last.senderId === userId, at: last.createdAt }
        : null,
      lastMessageAt: c.lastMessageAt,
      unread: unread.get(c.id) ?? 0,
    };
  });
}

export async function getConversation(
  conversationId: string,
  userId: string,
  side: ChatSide,
  client: PrismaClient = db,
) {
  const { slot } = await participantConversation(conversationId, userId, side, client);
  const conv = await client.conversation.findUniqueOrThrow({
    where: { id: conversationId },
    include: {
      ...convInclude,
      messages: {
        orderBy: { createdAt: "desc" },
        take: MESSAGES_PAGE,
        select: { id: true, body: true, gifUrl: true, senderId: true, createdAt: true },
      },
    },
  });
  let admitted = true;
  let canSend = true;
  if (conv.kind === "CAMPAIGN" && conv.campaign) {
    const check = await clipperStillAllowed(conv, client);
    if (check !== true) {
      admitted = !conv.campaign.confidential || check.applicationStatus === "APPROVED";
      if (slot === "clipper") canSend = check.allowed;
    }
  }
  const other = conv.kind === "DIRECT" ? (slot === "clipper" ? conv.peerId : conv.clipperId) : null;
  return {
    id: conv.id,
    kind: conv.kind,
    campaignId: conv.campaignId,
    clipperId: conv.clipperId,
    /** En las directas, el id del otro clipero (para abrir su perfil). */
    otherClipperId: other,
    ...counterpart(conv, slot, admitted),
    canSend,
    messages: conv.messages.reverse().map((m) => ({
      id: m.id,
      body: m.body,
      gifUrl: m.gifUrl,
      mine: m.senderId === userId,
      createdAt: m.createdAt,
    })),
  };
}
