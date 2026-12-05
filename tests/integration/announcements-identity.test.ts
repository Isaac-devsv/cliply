import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import {
  createAnnouncement,
  deleteAnnouncement,
  listAnnouncements,
  markAnnouncementsRead,
  setAnnouncementPinned,
  unreadAnnouncementsCount,
} from "@/server/announcements/service";
import {
  getIdentity,
  isIdentityApproved,
  reviewIdentity,
  submitIdentity,
} from "@/server/identity/service";
import { createUser, resetAll } from "./helpers";

beforeEach(resetAll);
afterAll(() => db.$disconnect());

describe("anuncios", () => {
  it("filtra por audiencia, fija arriba y cuenta no leídos", async () => {
    const admin = await createUser(["ADMIN"]);
    const clipper = await createUser(["CLIPPER"]);
    const a = await createAnnouncement(admin.id, {
      title: "Para todos",
      body: "Hola",
      audience: "ALL",
      pinned: false,
    });
    await createAnnouncement(admin.id, {
      title: "Solo anunciantes",
      body: "x",
      audience: "ADVERTISER",
      pinned: false,
    });
    const c = await createAnnouncement(admin.id, {
      title: "Cliperos",
      body: "y",
      audience: "CLIPPER",
      pinned: false,
    });
    await setAnnouncementPinned(admin.id, a.id, true);

    const list = await listAnnouncements("CLIPPER");
    expect(list.map((x) => x.title)).toEqual(["Para todos", "Cliperos"]);

    const fresh = await db.user.findUniqueOrThrow({ where: { id: clipper.id } });
    expect(await unreadAnnouncementsCount(fresh, "CLIPPER")).toBe(2);
    await markAnnouncementsRead(clipper.id, db, new Date(Date.now() + 1000));
    const read = await db.user.findUniqueOrThrow({ where: { id: clipper.id } });
    expect(await unreadAnnouncementsCount(read, "CLIPPER")).toBe(0);

    await deleteAnnouncement(admin.id, c.id);
    expect(await listAnnouncements("CLIPPER")).toHaveLength(1);
    expect(await db.auditLog.count({ where: { entity: "Announcement" } })).toBeGreaterThanOrEqual(
      4,
    );
  });
});

const KEY = (n: number) => `identity/0b7a2c8e-1111-4222-8333-94445555666${n}.jpg`;
const input = (userId: string) => ({
  userId,
  fullName: "Isaac Cruz Pérez",
  docType: "DUI" as const,
  docNumber: "12345678-4",
  birthDate: new Date("2000-01-15T00:00:00Z"),
  docFrontKey: KEY(1),
  docBackKey: KEY(2),
  selfieKey: KEY(3),
});

describe("verificación de identidad", () => {
  it("enviar → rechazar con motivo → reenviar → aprobar", async () => {
    const admin = await createUser(["ADMIN"]);
    const clipper = await createUser(["CLIPPER"]);
    await submitIdentity(input(clipper.id));
    const row = await db.identityVerification.findUniqueOrThrow({ where: { userId: clipper.id } });
    expect(row.docNumberEnc).not.toContain("12345678");
    expect(row.docLast4).toBe("6784");

    await expect(submitIdentity(input(clipper.id))).rejects.toMatchObject({
      code: "IDENTITY_PENDING",
    });
    await expect(
      reviewIdentity({ reviewerId: admin.id, userId: clipper.id, decision: "REJECTED" }),
    ).rejects.toMatchObject({ code: "REASON_REQUIRED" });
    await reviewIdentity({
      reviewerId: admin.id,
      userId: clipper.id,
      decision: "REJECTED",
      reason: "Foto borrosa",
    });
    expect((await getIdentity(clipper.id))?.rejectionReason).toBe("Foto borrosa");
    expect(await isIdentityApproved(clipper.id)).toBe(false);

    await submitIdentity(input(clipper.id));
    expect(await getIdentity(clipper.id)).toMatchObject({
      status: "PENDING",
      rejectionReason: null,
    });
    await reviewIdentity({ reviewerId: admin.id, userId: clipper.id, decision: "APPROVED" });
    expect(await isIdentityApproved(clipper.id)).toBe(true);

    await expect(submitIdentity(input(clipper.id))).rejects.toBeInstanceOf(DomainError);
    await expect(
      reviewIdentity({
        reviewerId: admin.id,
        userId: clipper.id,
        decision: "REJECTED",
        reason: "x",
      }),
    ).rejects.toMatchObject({ code: "ALREADY_REVIEWED" });
  });
});
