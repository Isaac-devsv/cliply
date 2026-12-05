import "server-only";
import { Prisma, type PrismaClient } from "@prisma/client";
import { audit } from "@/lib/audit";
import { publicCampaignView } from "@/lib/campaigns/confidential";
import { normalizeGifUrl } from "@/lib/chat/gif";
import {
  CHANNEL_IDS,
  CHANNEL_PAGE,
  NEWCOMER_GREETING,
  NEWCOMER_WELCOME,
  campaignAnnouncementText,
  canSeeChannel,
  canWriteChannel,
  type CommunityRole,
} from "@/lib/community/rules";
import { db } from "@/lib/db";
import { DomainError, NotFoundError } from "@/lib/errors";
import { normalizeMessageBody } from "@/lib/messages/rules";

const channelSelect = {
  id: true,
  kind: true,
  slug: true,
  name: true,
  description: true,
  readOnly: true,
  archivedAt: true,
  campaignId: true,
  campaign: {
    select: {
      id: true,
      advertiserId: true,
      confidential: true,
      status: true,
      title: true,
      publicTitle: true,
      publicBrief: true,
      objective: true,
    },
  },
} as const;

async function admittedSet(userId: string, campaignIds: string[], client: PrismaClient) {
  if (campaignIds.length === 0) return new Set<string>();
  const apps = await client.campaignApplication.findMany({
    where: { clipperId: userId, campaignId: { in: campaignIds }, status: "APPROVED" },
    select: { campaignId: true },
  });
  return new Set(apps.map((a) => a.campaignId));
}

async function visibleChannels(userId: string, role: CommunityRole, client: PrismaClient) {
  const where: Prisma.ChannelWhereInput =
    role === "ADMIN"
      ? {}
      : role === "ADVERTISER"
        ? { kind: "CAMPAIGN", campaign: { advertiserId: userId } }
        : {};
  const rows = await client.channel.findMany({
    where,
    select: channelSelect,
    orderBy: [{ archivedAt: { sort: "asc", nulls: "first" } }, { createdAt: "asc" }],
  });
  const admitted =
    role === "CLIPPER"
      ? await admittedSet(
          userId,
          rows.filter((c) => c.campaign?.confidential).map((c) => c.campaign!.id),
          client,
        )
      : new Set<string>();
  return rows.filter((c) =>
    canSeeChannel({
      kind: c.kind,
      role,
      userId,
      campaign: c.campaign,
      admittedToCampaign: c.campaign ? admitted.has(c.campaign.id) : false,
    }),
  );
}

/** Canales visibles con sus mensajes sin leer (desde la última lectura o el alta del usuario). */
export async function listChannels(userId: string, role: CommunityRole, client: PrismaClient = db) {
  const channels = await visibleChannels(userId, role, client);
  if (channels.length === 0) return [];
  const ids = channels.map((c) => c.id);
  const unread = await client.$queryRaw<{ id: string; n: number }[]>`
    SELECT ch.id, COUNT(m.id)::int AS n
    FROM "Channel" ch
    JOIN "User" u ON u.id = ${userId}
    LEFT JOIN "ChannelMember" cm ON cm."channelId" = ch.id AND cm."userId" = ${userId}
    JOIN "ChannelMessage" m ON m."channelId" = ch.id
      AND m."deletedAt" IS NULL
      AND (m."senderId" IS NULL OR m."senderId" <> ${userId})
      AND m."createdAt" > COALESCE(cm."lastReadAt", u."createdAt")
    WHERE ch.id IN (${Prisma.join(ids)})
    GROUP BY ch.id`;
  const map = new Map(unread.map((r) => [r.id, Number(r.n)]));
  return channels.map((c) => ({
    id: c.id,
    kind: c.kind,
    slug: c.slug,
    name: c.name,
    readOnly: c.readOnly,
    archived: !!c.archivedAt,
    campaignStatus: c.campaign?.status ?? null,
    unread: map.get(c.id) ?? 0,
  }));
}

export async function unreadCommunityCount(
  userId: string,
  role: CommunityRole,
  client: PrismaClient = db,
) {
  const list = await listChannels(userId, role, client);
  return list.filter((c) => !c.archived).reduce((a, c) => a + c.unread, 0);
}

async function channelForUser(
  slug: string,
  userId: string,
  role: CommunityRole,
  client: PrismaClient,
) {
  const c = await client.channel.findUnique({ where: { slug }, select: channelSelect });
  if (!c) throw new NotFoundError("El canal");
  const admitted =
    role === "CLIPPER" && c.campaign?.confidential
      ? (await admittedSet(userId, [c.campaign.id], client)).has(c.campaign.id)
      : false;
  const ok = canSeeChannel({
    kind: c.kind,
    role,
    userId,
    campaign: c.campaign,
    admittedToCampaign: admitted,
  });
  if (!ok) throw new NotFoundError("El canal");
  return c;
}

/**
 * Abre un canal: registra la primera visita (en "Hola, soy nuevo" envía el saludo del usuario
 * y la bienvenida del bot, una sola vez), marca como leído y devuelve los últimos mensajes.
 */
export async function openChannel(
  slug: string,
  userId: string,
  role: CommunityRole,
  client: PrismaClient = db,
  now: Date = new Date(),
) {
  const c = await channelForUser(slug, userId, role, client);
  const existing = await client.channelMember.findUnique({
    where: { channelId_userId: { channelId: c.id, userId } },
    select: { joinedAt: true },
  });
  if (!existing) {
    await client.$transaction(async (tx) => {
      const created = await tx.channelMember.createMany({
        data: [{ channelId: c.id, userId, joinedAt: now, lastReadAt: now }],
        skipDuplicates: true,
      });
      if (created.count === 1 && c.kind === "NEWCOMERS" && role === "CLIPPER") {
        await tx.channelMessage.create({
          data: { channelId: c.id, senderId: userId, body: NEWCOMER_GREETING, createdAt: now },
        });
        await tx.channelMessage.create({
          data: {
            channelId: c.id,
            senderId: null,
            body: NEWCOMER_WELCOME,
            createdAt: new Date(now.getTime() + 1),
          },
        });
      }
    });
  }
  const rows = await client.channelMessage.findMany({
    where: { channelId: c.id },
    orderBy: { createdAt: "desc" },
    take: CHANNEL_PAGE,
    select: {
      id: true,
      body: true,
      gifUrl: true,
      campaignId: true,
      createdAt: true,
      deletedAt: true,
      senderId: true,
      sender: {
        select: {
          id: true,
          name: true,
          image: true,
          roles: true,
          publicCode: true,
          advertiserProfile: { select: { companyName: true } },
          clipperProfile: {
            select: {
              socialAccounts: {
                where: { platform: "TIKTOK", status: "ACTIVE" },
                orderBy: { connectedAt: "desc" },
                take: 1,
                select: { username: true },
              },
            },
          },
        },
      },
    },
  });
  await client.channelMember.update({
    where: { channelId_userId: { channelId: c.id, userId } },
    data: { lastReadAt: new Date(Math.max(now.getTime() + 2, Date.now())) },
  });

  // Tarjetas de campaña del bot: lo que puede ver este usuario.
  const campaignIds = [...new Set(rows.flatMap((r) => (r.campaignId ? [r.campaignId] : [])))];
  const campaigns = campaignIds.length
    ? await client.campaign.findMany({
        where: { id: { in: campaignIds } },
        select: {
          id: true,
          title: true,
          objective: true,
          confidential: true,
          publicTitle: true,
          publicBrief: true,
          status: true,
        },
      })
    : [];
  const admitted = await admittedSet(
    userId,
    campaigns.filter((x) => x.confidential).map((x) => x.id),
    client,
  );
  const cardOf = new Map(
    campaigns.map((x) => {
      const hidden = x.confidential && role === "CLIPPER" && !admitted.has(x.id);
      return [x.id, { id: x.id, title: hidden ? publicCampaignView(x).title : x.title, status: x.status, confidential: x.confidential }];
    }),
  );

  const archived = !!c.archivedAt;
  return {
    channel: {
      id: c.id,
      kind: c.kind,
      slug: c.slug,
      name: c.name,
      description: c.description,
      readOnly: c.readOnly,
      archived,
      campaignId: c.campaignId,
    },
    canWrite: canWriteChannel({ readOnly: c.readOnly, archived, role }),
    canModerate: role === "ADMIN",
    messages: rows.reverse().map((m) => {
      const s = m.sender;
      const tiktok = s?.clipperProfile?.socialAccounts[0]?.username;
      const isAdvertiser = !!s && s.roles.includes("ADVERTISER") && !s.roles.includes("CLIPPER");
      return {
        id: m.id,
        bot: !m.senderId,
        mine: m.senderId === userId,
        deleted: !!m.deletedAt,
        body: m.deletedAt ? "" : m.body,
        gifUrl: m.deletedAt ? null : m.gifUrl,
        createdAt: m.createdAt,
        campaign: m.campaignId ? (cardOf.get(m.campaignId) ?? null) : null,
        author: s
          ? {
              id: s.id,
              name: isAdvertiser
                ? (s.advertiserProfile?.companyName ?? s.name ?? "Anunciante")
                : tiktok
                  ? `@${tiktok}`
                  : (s.name ?? s.publicCode),
              image: s.image,
              badge: s.roles.includes("ADMIN") ? "Equipo Cliply" : isAdvertiser ? "Anunciante" : null,
            }
          : null,
      };
    }),
  };
}

export async function postChannelMessage(
  input: {
    slug: string;
    userId: string;
    role: CommunityRole;
    body: string;
    gifUrl?: string | null;
    now?: Date;
  },
  client: PrismaClient = db,
) {
  const c = await channelForUser(input.slug, input.userId, input.role, client);
  if (!canWriteChannel({ readOnly: c.readOnly, archived: !!c.archivedAt, role: input.role })) {
    throw new DomainError("READ_ONLY", "En este canal no se puede escribir");
  }
  const gifUrl = input.gifUrl ? normalizeGifUrl(input.gifUrl) : null;
  if (input.gifUrl && !gifUrl) throw new DomainError("INVALID_GIF", "Ese GIF no es válido");
  const body = input.body.trim() || !gifUrl ? normalizeMessageBody(input.body) : "";
  if (body === null) {
    throw new DomainError("INVALID_MESSAGE", "Escribe un mensaje de hasta 2,000 caracteres");
  }
  const now = input.now ?? new Date();
  const msg = await client.channelMessage.create({
    data: { channelId: c.id, senderId: input.userId, body, gifUrl, createdAt: now },
  });
  await client.channelMember.upsert({
    where: { channelId_userId: { channelId: c.id, userId: input.userId } },
    create: { channelId: c.id, userId: input.userId, joinedAt: now, lastReadAt: now },
    update: { lastReadAt: now },
  });
  return msg;
}

/** Borra (suave) un mensaje: su autor o un admin. */
export async function deleteChannelMessage(
  input: { messageId: string; userId: string; role: CommunityRole },
  client: PrismaClient = db,
) {
  const m = await client.channelMessage.findUnique({
    where: { id: input.messageId },
    select: { id: true, senderId: true, deletedAt: true, channel: { select: { slug: true } } },
  });
  if (!m || m.deletedAt) throw new NotFoundError("El mensaje");
  const isAdmin = input.role === "ADMIN";
  if (!isAdmin && m.senderId !== input.userId) throw new NotFoundError("El mensaje");
  if (!isAdmin) await channelForUser(m.channel.slug, input.userId, input.role, client);
  await client.channelMessage.update({
    where: { id: m.id },
    data: { deletedAt: new Date(), deletedById: input.userId },
  });
  if (isAdmin && m.senderId !== input.userId) {
    await audit(
      {
        actorId: input.userId,
        action: "community.message.delete",
        entity: "ChannelMessage",
        entityId: m.id,
      },
      client,
    );
  }
  return m.channel.slug;
}

/**
 * Publica una campaña recién activada en "Anuncios de campaña" (el bot). Idempotente:
 * solo la primera llamada por campaña publica. Devuelve true si publicó.
 */
export async function announceCampaign(campaignId: string, client: PrismaClient = db) {
  return client.$transaction(async (tx) => {
    const claimed = await tx.campaign.updateMany({
      where: { id: campaignId, announcedAt: null, status: "ACTIVE" },
      data: { announcedAt: new Date() },
    });
    if (claimed.count === 0) return false;
    const c = await tx.campaign.findUniqueOrThrow({ where: { id: campaignId } });
    await tx.channelMessage.create({
      data: {
        channelId: CHANNEL_IDS.CAMPAIGN_FEED,
        senderId: null,
        body: campaignAnnouncementText(c),
        campaignId: c.id,
      },
    });
    return true;
  });
}

// ── Chats de campaña (los crea y administra el equipo de Cliply) ─────────────

function slugify(s: string) {
  return (
    s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "campana"
  );
}

export async function setCampaignChatRequest(
  input: { campaignId: string; advertiserId: string; requested: boolean },
  client: PrismaClient = db,
) {
  const c = await client.campaign.findFirst({
    where: { id: input.campaignId, advertiserId: input.advertiserId },
    select: { id: true },
  });
  if (!c) throw new NotFoundError("La campaña");
  await client.campaign.update({
    where: { id: c.id },
    data: { communityChatRequested: input.requested },
  });
}

/** Solicitudes pendientes: campañas que pidieron chat y aún no lo tienen. */
export async function pendingChatRequests(client: PrismaClient = db) {
  return client.campaign.findMany({
    where: { communityChatRequested: true, channel: null },
    orderBy: { updatedAt: "asc" },
    select: {
      id: true,
      title: true,
      status: true,
      confidential: true,
      publicTitle: true,
      createdAt: true,
      advertiser: { select: { name: true, advertiserProfile: { select: { companyName: true } } } },
    },
  });
}

export async function createCampaignChannel(
  input: { adminId: string; campaignId: string; name: string },
  client: PrismaClient = db,
) {
  const name = input.name.trim().slice(0, 80);
  if (name.length < 3) throw new DomainError("INVALID_NAME", "Escribe un nombre de al menos 3 letras");
  const c = await client.campaign.findUnique({
    where: { id: input.campaignId },
    select: { id: true, confidential: true, channel: { select: { id: true } } },
  });
  if (!c) throw new NotFoundError("La campaña");
  if (c.channel) throw new DomainError("CHANNEL_EXISTS", "Esta campaña ya tiene chat");
  const slug = `${slugify(name)}-${c.id.slice(-6)}`;
  return client.$transaction(async (tx) => {
    const ch = await tx.channel.create({
      data: {
        kind: "CAMPAIGN",
        slug,
        name,
        description: c.confidential
          ? "Chat de campaña confidencial: solo cliperos admitidos."
          : "Chat de campaña: dudas, ideas y novedades con el anunciante.",
        campaignId: c.id,
      },
    });
    await tx.campaign.update({ where: { id: c.id }, data: { communityChatRequested: false } });
    await tx.channelMessage.create({
      data: {
        channelId: ch.id,
        senderId: null,
        body: "¡Se abrió el chat de esta campaña! 🎬 Pregunta tus dudas, comparte ideas y sigue las novedades del anunciante. Recuerda: nunca pagues ni cobres fuera de Cliply.",
      },
    });
    await audit(
      {
        actorId: input.adminId,
        action: "community.channel.create",
        entity: "Channel",
        entityId: ch.id,
        data: { campaignId: c.id },
      },
      tx,
    );
    return ch;
  });
}

export async function setChannelArchived(
  input: { adminId: string; channelId: string; archived: boolean },
  client: PrismaClient = db,
) {
  const ch = await client.channel.findUnique({
    where: { id: input.channelId },
    select: { id: true, kind: true },
  });
  if (!ch || ch.kind !== "CAMPAIGN") throw new NotFoundError("El chat de campaña");
  await client.channel.update({
    where: { id: ch.id },
    data: { archivedAt: input.archived ? new Date() : null },
  });
  await audit(
    {
      actorId: input.adminId,
      action: input.archived ? "community.channel.archive" : "community.channel.reopen",
      entity: "Channel",
      entityId: ch.id,
    },
    client,
  );
}
