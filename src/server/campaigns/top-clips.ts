import "server-only";
import type { PrismaClient } from "@prisma/client";
import { db } from "@/lib/db";

export type TopClip = {
  submissionId: string;
  videoUrl: string;
  caption: string | null;
  thumbnailUrl: string | null;
  /** @ de TikTok, o null si el clipero se ocultó del ranking. */
  username: string | null;
  views: number;
  likes: number;
  /** Lo que ganó el clipero con ese clip (centavos, sin anulados). */
  earnedCents: number;
};

/**
 * Clips aprobados con más vistas verificadas de una campaña (último snapshot de cada uno).
 * Respeta la privacidad: si el clipero se ocultó del ranking no se muestra su @.
 */
export async function getTopClips(
  campaignId: string,
  limit = 6,
  client: PrismaClient = db,
): Promise<TopClip[]> {
  const rows = await client.$queryRaw<
    {
      submissionId: string;
      videoUrl: string;
      caption: string | null;
      thumbnailUrl: string | null;
      username: string | null;
      views: number;
      likes: number;
      earned: bigint;
    }[]
  >`
    WITH latest AS (
      SELECT DISTINCT ON (vs."submissionId") vs."submissionId", vs."viewCount", vs."likeCount"
      FROM "ViewSnapshot" vs
      JOIN "Submission" s ON s.id = vs."submissionId"
      WHERE s."campaignId" = ${campaignId} AND s.status = 'APPROVED'
      ORDER BY vs."submissionId", vs."capturedAt" DESC
    )
    SELECT s.id AS "submissionId", s."videoUrl", s.caption, s."thumbnailUrl",
           CASE WHEN u."showInRanking" THEN sa.username ELSE NULL END AS username,
           l."viewCount" AS views, l."likeCount" AS likes,
           COALESCE((SELECT SUM(e."clipperCents") FROM "Earning" e
                     WHERE e."submissionId" = s.id AND e.status <> 'VOIDED'), 0)::bigint AS earned
    FROM latest l
    JOIN "Submission" s ON s.id = l."submissionId"
    JOIN "User" u ON u.id = s."clipperId"
    JOIN "SocialAccount" sa ON sa.id = s."socialAccountId"
    WHERE l."viewCount" > 0
    ORDER BY l."viewCount" DESC, s.id
    LIMIT ${limit}`;
  return rows.map((r) => ({
    submissionId: r.submissionId,
    videoUrl: r.videoUrl,
    caption: r.caption,
    thumbnailUrl: r.thumbnailUrl?.startsWith("https://") ? r.thumbnailUrl : null,
    username: r.username,
    views: Number(r.views),
    likes: Number(r.likes),
    earnedCents: Number(r.earned),
  }));
}
