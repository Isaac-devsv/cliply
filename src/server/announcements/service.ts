import "server-only";
import type { AnnouncementAudience, PrismaClient } from "@prisma/client";
import { audit } from "@/lib/audit";
import type { AnnouncementInput } from "@/lib/announcements/schema";
import { db } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";

type Reader = "CLIPPER" | "ADVERTISER";

function audiencesFor(role: Reader): AnnouncementAudience[] {
  return ["ALL", role];
}

/** Anuncios para un rol: fijados primero, luego los más nuevos. */
export async function listAnnouncements(role: Reader, client: PrismaClient = db, take = 50) {
  return client.announcement.findMany({
    where: { audience: { in: audiencesFor(role) } },
    orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
    take,
    select: { id: true, title: true, body: true, pinned: true, createdAt: true, audience: true },
  });
}

export async function unreadAnnouncementsCount(
  user: { id: string; announcementsReadAt: Date | null },
  role: Reader,
  client: PrismaClient = db,
) {
  return client.announcement.count({
    where: {
      audience: { in: audiencesFor(role) },
      ...(user.announcementsReadAt ? { createdAt: { gt: user.announcementsReadAt } } : {}),
    },
  });
}

export async function markAnnouncementsRead(
  userId: string,
  client: PrismaClient = db,
  now = new Date(),
) {
  await client.user.update({ where: { id: userId }, data: { announcementsReadAt: now } });
}

export async function createAnnouncement(
  authorId: string,
  input: AnnouncementInput,
  client: PrismaClient = db,
) {
  return client.$transaction(async (tx) => {
    const a = await tx.announcement.create({ data: { ...input, authorId } });
    await audit(
      {
        actorId: authorId,
        action: "announcement.create",
        entity: "Announcement",
        entityId: a.id,
        data: { audience: a.audience, pinned: a.pinned },
      },
      tx,
    );
    return a;
  });
}

export async function setAnnouncementPinned(
  actorId: string,
  id: string,
  pinned: boolean,
  client: PrismaClient = db,
) {
  const found = await client.announcement.findUnique({ where: { id }, select: { id: true } });
  if (!found) throw new NotFoundError("El anuncio");
  await client.announcement.update({ where: { id }, data: { pinned } });
  await audit(
    { actorId, action: "announcement.pin", entity: "Announcement", entityId: id, data: { pinned } },
    client,
  );
}

export async function deleteAnnouncement(actorId: string, id: string, client: PrismaClient = db) {
  const found = await client.announcement.findUnique({ where: { id }, select: { id: true } });
  if (!found) throw new NotFoundError("El anuncio");
  await client.announcement.delete({ where: { id } });
  await audit(
    { actorId, action: "announcement.delete", entity: "Announcement", entityId: id },
    client,
  );
}
