import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { accessRequestSchema } from "@/lib/access/schema";
import { db } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import {
  approveAccessRequest,
  canSignIn,
  rejectAccessRequest,
  submitAccessRequest,
} from "@/server/access/service";
import { createUser, resetAll } from "./helpers";

beforeEach(resetAll);
afterAll(() => db.$disconnect());

const beta = { betaMode: true, adminEmails: ["jefa@cliply.local"] };
const open = { betaMode: false, adminEmails: ["jefa@cliply.local"] };

const clipperInput = (email = "ana@correo.com") =>
  accessRequestSchema().parse({
    email,
    role: "CLIPPER",
    name: "Ana López",
    niches: ["Humor"],
    tiktokHandle: "@ana.clips",
    birthDay: "15",
    birthMonth: "6",
    birthYear: "2000",
    birthCountry: "SV",
    acceptTerms: true,
  });

const advertiserInput = (
  vertical: "BRAND" | "POLITICAL" | "GOVERNMENT",
  email = "marca@correo.com",
) =>
  accessRequestSchema().parse({
    email,
    role: "ADVERTISER",
    name: "Roberto",
    vertical,
    companyName: "Entidad",
    sector: "Otro",
    acceptTerms: true,
  });

const expectDomain = async (p: Promise<unknown>, code: string) => {
  await expect(p).rejects.toBeInstanceOf(DomainError);
  await expect(p).rejects.toMatchObject({ code });
};

describe("solicitudes de acceso (beta)", () => {
  it("en beta queda pendiente y no permite iniciar sesión", async () => {
    const res = await submitAccessRequest(clipperInput(), beta);
    expect(res.status).toBe("pending");
    expect(await db.user.count()).toBe(0);
    expect(await canSignIn("ana@correo.com", beta)).toBe(false);
  });

  it("reenviar actualiza la misma solicitud (idempotente)", async () => {
    await submitAccessRequest(clipperInput(), beta);
    await submitAccessRequest(clipperInput(), beta);
    expect(await db.accessRequest.count()).toBe(1);
  });

  it("al admitir crea el usuario con su rol y perfil y ya puede entrar", async () => {
    const admin = await createUser(["ADMIN"]);
    const { request } = await submitAccessRequest(clipperInput(), beta);
    await approveAccessRequest({ requestId: request.id, adminId: admin.id }, beta);
    const user = await db.user.findUniqueOrThrow({
      where: { email: "ana@correo.com" },
      include: { clipperProfile: true },
    });
    expect(user.roles).toEqual(["CLIPPER"]);
    expect(user.clipperProfile).toMatchObject({ niches: ["Humor"], tiktokHandle: "ana.clips" });
    expect(await canSignIn("ana@correo.com", beta)).toBe(true);
    // Aprobar dos veces no duplica nada.
    await approveAccessRequest({ requestId: request.id, adminId: admin.id }, beta);
    expect(await db.user.count({ where: { email: "ana@correo.com" } })).toBe(1);
    expect(await db.auditLog.count({ where: { action: "access.approve" } })).toBe(1);
  });

  it("nunca otorga ADMIN salvo a ADMIN_EMAILS", async () => {
    const admin = await createUser(["ADMIN"]);
    const { request } = await submitAccessRequest(clipperInput("jefa@cliply.local"), beta);
    await approveAccessRequest({ requestId: request.id, adminId: admin.id }, beta);
    const u = await db.user.findUniqueOrThrow({ where: { email: "jefa@cliply.local" } });
    expect(u.roles.sort()).toEqual(["ADMIN", "CLIPPER"]);
    expect(await canSignIn("jefa@cliply.local", beta)).toBe(true);
  });

  it("agregar un rol a una cuenta existente no quita los que tiene", async () => {
    const admin = await createUser(["ADMIN"]);
    const existing = await createUser(["CLIPPER"]);
    const { request } = await submitAccessRequest(advertiserInput("BRAND", existing.email), beta);
    await approveAccessRequest({ requestId: request.id, adminId: admin.id }, beta);
    const u = await db.user.findUniqueOrThrow({ where: { id: existing.id } });
    expect(u.roles.sort()).toEqual(["ADVERTISER", "CLIPPER"]);
  });

  it("rechazar exige motivo y permite volver a solicitar", async () => {
    const admin = await createUser(["ADMIN"]);
    const { request } = await submitAccessRequest(clipperInput(), beta);
    await expectDomain(
      rejectAccessRequest({ requestId: request.id, adminId: admin.id, note: "no" }),
      "INVALID_REASON",
    );
    await rejectAccessRequest({
      requestId: request.id,
      adminId: admin.id,
      note: "Perfil incompleto",
    });
    await expectDomain(
      approveAccessRequest({ requestId: request.id, adminId: admin.id }, beta),
      "INVALID_STATUS",
    );
    const again = await submitAccessRequest(clipperInput(), beta);
    expect(again.request.status).toBe("PENDING");
  });
});

describe("registro abierto", () => {
  it("aprueba solo a cliperos y anunciantes comunes", async () => {
    const r1 = await submitAccessRequest(clipperInput(), open);
    expect(r1.status).toBe("approved");
    const r2 = await submitAccessRequest(advertiserInput("BRAND"), open);
    expect(r2.status).toBe("approved");
    expect(await canSignIn("cualquiera@correo.com", open)).toBe(true);
  });

  it("Gobierno y Político siempre esperan al admin y exigen confirmación explícita", async () => {
    const admin = await createUser(["ADMIN"]);
    for (const v of ["GOVERNMENT", "POLITICAL"] as const) {
      const { status, request } = await submitAccessRequest(
        advertiserInput(v, `${v.toLowerCase()}@correo.com`),
        open,
      );
      expect(status).toBe("pending");
      await expectDomain(
        approveAccessRequest({ requestId: request.id, adminId: null }, open),
        "NEEDS_REVIEW",
      );
      await expectDomain(
        approveAccessRequest({ requestId: request.id, adminId: admin.id }, open),
        "CONFIRM_SENSITIVE",
      );
      await approveAccessRequest(
        { requestId: request.id, adminId: admin.id, confirmSensitive: true },
        open,
      );
      const p = await db.advertiserProfile.findFirstOrThrow({
        where: { user: { email: `${v.toLowerCase()}@correo.com` } },
      });
      expect(p.vertical).toBe(v);
    }
  });
});
