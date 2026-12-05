import { describe, expect, it } from "vitest";
import { normalizeGifUrl } from "@/lib/chat/gif";
import {
  botSegments,
  campaignAnnouncementText,
  canSeeChannel,
  canWriteChannel,
  NEWCOMER_WELCOME,
} from "@/lib/community/rules";
import { newTicketSchema } from "@/lib/support/rules";
import { avatarSrc, validateImage } from "@/lib/uploads";

describe("GIFs", () => {
  it("solo acepta GIFs del CDN de GIPHY y quita la query", () => {
    expect(normalizeGifUrl("https://media1.giphy.com/media/abc123/giphy.gif?cid=x")).toBe(
      "https://media1.giphy.com/media/abc123/giphy.gif",
    );
    expect(normalizeGifUrl("https://i.giphy.com/media/abc123/200.webp")).toBe(
      "https://i.giphy.com/media/abc123/200.webp",
    );
    expect(normalizeGifUrl("http://media.giphy.com/media/abc/giphy.gif")).toBeNull();
    expect(normalizeGifUrl("https://evil.com/media/abc/giphy.gif")).toBeNull();
    expect(normalizeGifUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeGifUrl(42)).toBeNull();
  });
});

describe("permisos de la comunidad", () => {
  const campaign = { advertiserId: "adv1", confidential: true };
  it("canales generales: solo cliperos (y admins)", () => {
    expect(canSeeChannel({ kind: "GENERAL", role: "CLIPPER", userId: "u" })).toBe(true);
    expect(canSeeChannel({ kind: "NEWCOMERS", role: "ADVERTISER", userId: "u" })).toBe(false);
    expect(canSeeChannel({ kind: "CAMPAIGN_FEED", role: "ADMIN", userId: "u" })).toBe(true);
  });
  it("chat de campaña confidencial: el anunciante dueño y cliperos admitidos", () => {
    expect(canSeeChannel({ kind: "CAMPAIGN", role: "ADVERTISER", userId: "adv1", campaign })).toBe(
      true,
    );
    expect(canSeeChannel({ kind: "CAMPAIGN", role: "ADVERTISER", userId: "adv2", campaign })).toBe(
      false,
    );
    expect(canSeeChannel({ kind: "CAMPAIGN", role: "CLIPPER", userId: "c", campaign })).toBe(false);
    expect(
      canSeeChannel({
        kind: "CAMPAIGN",
        role: "CLIPPER",
        userId: "c",
        campaign,
        admittedToCampaign: true,
      }),
    ).toBe(true);
  });
  it("solo lectura y archivados", () => {
    expect(canWriteChannel({ readOnly: true, archived: false, role: "CLIPPER" })).toBe(false);
    expect(canWriteChannel({ readOnly: true, archived: false, role: "ADMIN" })).toBe(true);
    expect(canWriteChannel({ readOnly: false, archived: true, role: "CLIPPER" })).toBe(false);
    expect(canWriteChannel({ readOnly: false, archived: false, role: "ADVERTISER" })).toBe(true);
  });
});

describe("mensajes del bot", () => {
  it("la bienvenida enlaza a Aprende a clipear", () => {
    const link = botSegments(NEWCOMER_WELCOME).find((s) => "href" in s);
    expect(link).toEqual({ text: "Aprende a clipear", href: "/clipero/aprende" });
  });
  it("no convierte enlaces externos", () => {
    expect(botSegments("[x](https://evil.com)").some((s) => "href" in s)).toBe(false);
  });
  it("el anuncio de una confidencial no revela el título real", () => {
    const text = campaignAnnouncementText({
      title: "Lanzamiento secreto de Marca X",
      confidential: true,
      publicTitle: "Anuncio sorpresa",
      cpmCents: 200,
      clipperShareBps: 7500,
      perClipCapCents: 10_000,
      endsAt: new Date("2027-01-31T12:00:00Z"),
    });
    expect(text).toContain("Anuncio sorpresa");
    expect(text).not.toContain("Marca X");
    expect(text).toContain("$1.50");
    expect(text).toContain("🔒");
  });
});

describe("tickets e imágenes", () => {
  it("valida el formulario de ticket", () => {
    expect(
      newTicketSchema.safeParse({
        category: "PAYMENTS",
        subject: "Retiro",
        body: "No llega mi retiro",
      }).success,
    ).toBe(true);
    expect(
      newTicketSchema.safeParse({ subject: "Retiro", body: "No llega mi retiro" }).success,
    ).toBe(false);
  });
  it("acepta GIF solo cuando se permite", () => {
    const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0, 0, 0]);
    expect(validateImage(gif, { label: "una captura", allowGif: true }).ok).toBe(true);
    expect(validateImage(gif, { label: "una foto" }).ok).toBe(false);
  });
  it("avatarSrc sirve claves internas y URLs https", () => {
    const key = "avatars/0b6f1c3e-1111-4222-8333-944455556666.png";
    expect(avatarSrc(key)).toBe(`/api/archivos/${key}`);
    expect(avatarSrc("https://lh3.googleusercontent.com/a/x")).toBe(
      "https://lh3.googleusercontent.com/a/x",
    );
    expect(avatarSrc(null)).toBeNull();
  });
});
