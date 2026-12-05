import type { Conversation, Message, PrismaClient } from "@prisma/client";
import { audit } from "@/lib/audit";
import { CONFIDENTIAL_ADVERTISER_LABEL, publicCampaignView } from "@/lib/campaigns/confidential";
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
  const owner = side === "ADVERTISER" ? conv?.advertiserId : conv?.clipperId;
  if (!conv || owner !== userId) throw new NotFoundError("La conversación");
  return conv;
}

export async function sendMessage(
  input: { conversationId: string; senderId: string; side: ChatSide; body: string; now?: Date },
  client: PrismaClient = db,
): Promise<Message> {
  const body = normalizeMessageBody(input.body);
  if (!body)
    throw new DomainError("INVALID_MESSAGE", "Escribe un mensaje de hasta 2,000 caracteres");
  const conv = await participantConversation(
    input.conversationId,
    input.senderId,
    input.side,
    client,
  );
  if (input.side === "CLIPPER") {
    const applicationStatus = conv.campaign.confidential
      ? await applicationStatusOf(conv.campaignId, conv.clipperId, client)
      : null;
    const allowed = clipperCanMessage({
      campaignStatus: conv.campaign.status,
      confidential: conv.campaign.confidential,
      applicationStatus,
    });
    if (!allowed) {
      throw new DomainError("CHAT_CLOSED", "Ya no puedes escribir en esta conversación");
    }
  }
  const now = input.now ?? new Date();
  return client.$transaction(async (tx) => {
    const msg = await tx.message.create({
      data: { conversationId: conv.id, senderId: input.senderId, body, createdAt: now },
    });
    await tx.conversation.update({
      where: { id: conv.id },
      data: {
        lastMessageAt: now,
        ...(input.side === "ADVERTISER"
          ? { advertiserLastReadAt: now }
          : { clipperLastReadAt: now }),
      },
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
  await participantConversation(conversationId, userId, side, client);
  await client.conversation.update({
    where: { id: conversationId },
    data: side === "ADVERTISER" ? { advertiserLastReadAt: now } : { clipperLastReadAt: now },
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
           AND m."createdAt" > COALESCE(c."clipperLastReadAt", to_timestamp(0))
          WHERE c."clipperId" = ${userId}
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
  advertiser: { select: { advertiserProfile: { select: { companyName: true } } } },
} as const;

const clipperSelect = {
  id: true,
  name: true,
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
  advertiser: { advertiserProfile: { companyName: string } | null };
};
type ClipperRow = {
  id: string;
  name: string | null;
  publicCode: string;
  clipperProfile: { socialAccounts: { username: string }[] } | null;
};

/** Nombre y campaña que ve cada lado (nunca correos; respeta las campañas confidenciales). */
function counterpart(
  side: ChatSide,
  campaign: CampaignRow,
  clipper: ClipperRow,
  admitted: boolean,
): { name: string; detail: string | null; campaignTitle: string } {
  if (side === "CLIPPER") {
    const hidden = campaign.confidential && !admitted;
    return {
      name: hidden
        ? CONFIDENTIAL_ADVERTISER_LABEL
        : (campaign.advertiser.advertiserProfile?.companyName ?? "Anunciante"),
      detail: "Anunciante",
      campaignTitle: hidden ? publicCampaignView(campaign).title : campaign.title,
    };
  }
  const tiktok = clipper.clipperProfile?.socialAccounts[0]?.username;
  return {
    name: clipper.name ?? clipper.publicCode,
    detail: tiktok ? `@${tiktok} · ${clipper.publicCode}` : clipper.publicCode,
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

export async function listConversations(userId: string, side: ChatSide, client: PrismaClient = db) {
  const [convs, unread] = await Promise.all([
    client.conversation.findMany({
      where: side === "ADVERTISER" ? { advertiserId: userId } : { clipperId: userId },
      orderBy: { lastMessageAt: "desc" },
      take: 100,
      include: {
        campaign: { select: campaignSelect },
        clipper: { select: clipperSelect },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { body: true, senderId: true, createdAt: true },
        },
      },
    }),
    unreadByConversation(userId, side, client),
  ]);
  const admitted =
    side === "CLIPPER"
      ? await admittedCampaignIds(
          userId,
          convs.filter((c) => c.campaign.confidential).map((c) => c.campaignId),
          client,
        )
      : new Set<string>();
  return convs.map((c) => {
    const last = c.messages[0];
    return {
      id: c.id,
      ...counterpart(side, c.campaign, c.clipper, admitted.has(c.campaignId)),
      lastMessage: last
        ? { preview: messagePreview(last.body), mine: last.senderId === userId, at: last.createdAt }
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
  await participantConversation(conversationId, userId, side, client);
  const conv = await client.conversation.findUniqueOrThrow({
    where: { id: conversationId },
    include: {
      campaign: { select: campaignSelect },
      clipper: { select: clipperSelect },
      messages: {
        orderBy: { createdAt: "desc" },
        take: MESSAGES_PAGE,
        select: { id: true, body: true, senderId: true, createdAt: true },
      },
    },
  });
  const applicationStatus = conv.campaign.confidential
    ? await applicationStatusOf(conv.campaignId, conv.clipperId, client)
    : null;
  const admitted = !conv.campaign.confidential || applicationStatus === "APPROVED";
  const canSend =
    side === "ADVERTISER" ||
    clipperCanMessage({
      campaignStatus: conv.campaign.status,
      confidential: conv.campaign.confidential,
      applicationStatus,
    });
  return {
    id: conv.id,
    campaignId: conv.campaignId,
    clipperId: conv.clipperId,
    ...counterpart(side, conv.campaign, conv.clipper, admitted),
    canSend,
    messages: conv.messages.reverse().map((m) => ({
      id: m.id,
      body: m.body,
      mine: m.senderId === userId,
      createdAt: m.createdAt,
    })),
  };
}
