import "server-only";
import type { PrismaClient } from "@prisma/client";
import { badgesFor, tierFor } from "@/lib/clippers/badges";
import { db } from "@/lib/db";
import { DomainError, NotFoundError } from "@/lib/errors";
import { getClipperStats } from "@/server/stats/service";

/** Posición en el ranking global (mismo orden que `getClipperRanking`) y total de cliperos. */
export async function getClipperRank(userId: string, client: PrismaClient = db) {
  const rows = await client.$queryRaw<{ position: bigint; total: bigint; ranked: boolean }[]>`
    WITH latest AS (
      SELECT DISTINCT ON (vs."submissionId") vs."submissionId", vs."viewCount"
      FROM "ViewSnapshot" vs
      ORDER BY vs."submissionId", vs."capturedAt" DESC
    ), totals AS (
      SELECT u.id, u."publicCode", COALESCE(SUM(l."viewCount"), 0) AS views
      FROM "User" u
      JOIN "Submission" s ON s."clipperId" = u.id AND s.status = 'APPROVED'
      JOIN latest l ON l."submissionId" = s.id
      WHERE u."showInRanking" = true
      GROUP BY u.id
    )
    SELECT
      (SELECT COUNT(*) FROM totals) AS total,
      (SELECT COUNT(*) + 1 FROM totals t2, totals t
        WHERE t.id = ${userId}
          AND (t2.views > t.views OR (t2.views = t.views AND t2."publicCode" < t."publicCode"))
      ) AS position,
      EXISTS (SELECT 1 FROM totals WHERE id = ${userId}) AS ranked`;
  const r = rows[0];
  return {
    position: r?.ranked ? Number(r.position) : null,
    total: Number(r?.total ?? 0),
  };
}

/** Clipero visible para otros (o uno mismo). Lanza NotFound si no existe o se ocultó. */
async function visibleClipper(clipperId: string, viewerId: string, client: PrismaClient) {
  const user = await client.user.findUnique({
    where: { id: clipperId },
    select: {
      id: true,
      name: true,
      image: true,
      bio: true,
      roles: true,
      publicCode: true,
      showInRanking: true,
      createdAt: true,
      clipperProfile: {
        select: {
          niches: true,
          socialAccounts: {
            where: { status: "ACTIVE" },
            orderBy: { connectedAt: "desc" },
            select: { platform: true, username: true, followerCount: true },
          },
        },
      },
    },
  });
  if (!user || !user.roles.includes("CLIPPER") || (!user.showInRanking && user.id !== viewerId)) {
    throw new NotFoundError("El clipero");
  }
  return user;
}

/**
 * Perfil público de un clipero (el widget del ranking). Solo datos públicos: nunca el correo,
 * ganancias ni datos de pago.
 */
export async function getPublicClipperProfile(
  clipperId: string,
  viewerId: string,
  client: PrismaClient = db,
) {
  const user = await visibleClipper(clipperId, viewerId, client);
  const [stats, rank, followers, following] = await Promise.all([
    getClipperStats(clipperId, new Date(), client),
    getClipperRank(clipperId, client),
    client.clipperFollow.count({ where: { clipperId } }),
    client.clipperFollow.findUnique({
      where: { followerId_clipperId: { followerId: viewerId, clipperId } },
      select: { createdAt: true },
    }),
  ]);
  const accounts = user.clipperProfile?.socialAccounts ?? [];
  const tiktok = accounts.find((a) => a.platform === "TIKTOK") ?? null;
  const badgeInput = {
    approvedClips: stats.approvedClips,
    verifiedViews: stats.verifiedViews,
    campaigns: stats.campaigns,
    tiktokConnected: !!tiktok,
    rank: rank.position,
    followers,
  };
  return {
    id: user.id,
    displayName: tiktok ? `@${tiktok.username}` : (user.name ?? user.publicCode),
    name: user.name,
    image: user.image,
    publicCode: user.publicCode,
    bio: user.bio,
    memberSince: user.createdAt,
    niches: user.clipperProfile?.niches ?? [],
    accounts: accounts.map((a) => ({
      platform: a.platform,
      username: a.username,
      followerCount: a.followerCount,
    })),
    stats: {
      verifiedViews: stats.verifiedViews,
      approvedClips: stats.approvedClips,
      campaigns: stats.campaigns,
      tiktokFollowers: tiktok?.followerCount ?? null,
    },
    rank,
    tier: tierFor(stats.verifiedViews),
    badges: badgesFor(badgeInput),
    followers,
    viewer: { isSelf: user.id === viewerId, following: !!following },
  };
}

export type PublicClipperProfile = Awaited<ReturnType<typeof getPublicClipperProfile>>;

/** Sigue o deja de seguir a un clipero. Devuelve el estado final y el total de seguidores. */
export async function setFollow(
  input: { followerId: string; clipperId: string; follow: boolean },
  client: PrismaClient = db,
) {
  if (input.followerId === input.clipperId) {
    throw new DomainError("OWN_PROFILE", "No puedes seguirte a ti mismo");
  }
  const key = { followerId: input.followerId, clipperId: input.clipperId };
  if (input.follow) {
    await visibleClipper(input.clipperId, input.followerId, client);
    await client.clipperFollow.upsert({
      where: { followerId_clipperId: key },
      create: key,
      update: {},
    });
  } else {
    await client.clipperFollow.deleteMany({ where: key });
  }
  const followers = await client.clipperFollow.count({ where: { clipperId: input.clipperId } });
  return { following: input.follow, followers };
}
