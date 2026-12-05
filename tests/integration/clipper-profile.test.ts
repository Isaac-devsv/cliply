import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { DomainError, NotFoundError } from "@/lib/errors";
import { getPublicClipperProfile, setFollow } from "@/server/clippers/profile";
import {
  getConversation,
  listConversations,
  markConversationRead,
  sendMessage,
  startDirectConversation,
  unreadMessagesCount,
} from "@/server/messages/service";
import { connectMockAccount } from "@/server/tiktok/accounts";
import { createUser, resetAll } from "./helpers";

beforeEach(resetAll);
afterAll(() => db.$disconnect());

describe("perfil público del clipero", () => {
  it("muestra datos públicos, rango e insignias, sin correo", async () => {
    const clipper = await createUser(["CLIPPER"]);
    const viewer = await createUser(["CLIPPER"]);
    const account = await connectMockAccount(clipper.id);
    const p = await getPublicClipperProfile(clipper.id, viewer.id);
    expect(p.displayName).toBe(`@${account.username}`);
    expect(p.tier.key).toBe("NEW");
    expect(p.rank.position).toBeNull();
    expect(p.badges.find((b) => b.key === "tiktok")?.earned).toBe(true);
    expect(p.viewer).toEqual({ isSelf: false, following: false });
    expect(JSON.stringify(p)).not.toContain("@test.local");
  });

  it("respeta a quien se ocultó del ranking (salvo a sí mismo)", async () => {
    const clipper = await createUser(["CLIPPER"]);
    const viewer = await createUser(["ADVERTISER"]);
    await db.user.update({ where: { id: clipper.id }, data: { showInRanking: false } });
    await expect(getPublicClipperProfile(clipper.id, viewer.id)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    const self = await getPublicClipperProfile(clipper.id, clipper.id);
    expect(self.viewer.isSelf).toBe(true);
  });

  it("solo hay perfil de cliperos", async () => {
    const adv = await createUser(["ADVERTISER"]);
    const viewer = await createUser(["CLIPPER"]);
    await expect(getPublicClipperProfile(adv.id, viewer.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("seguir y dejar de seguir es idempotente y cuenta seguidores", async () => {
    const clipper = await createUser(["CLIPPER"]);
    const a = await createUser(["CLIPPER"]);
    const b = await createUser(["ADVERTISER"]);
    expect(await setFollow({ followerId: a.id, clipperId: clipper.id, follow: true })).toEqual({
      following: true,
      followers: 1,
    });
    await setFollow({ followerId: a.id, clipperId: clipper.id, follow: true });
    expect(
      (await setFollow({ followerId: b.id, clipperId: clipper.id, follow: true })).followers,
    ).toBe(2);
    expect((await getPublicClipperProfile(clipper.id, a.id)).viewer.following).toBe(true);
    expect(await setFollow({ followerId: a.id, clipperId: clipper.id, follow: false })).toEqual({
      following: false,
      followers: 1,
    });
    await expect(
      setFollow({ followerId: a.id, clipperId: a.id, follow: true }),
    ).rejects.toBeInstanceOf(DomainError);
  });
});

describe("mensajes directos entre cliperos", () => {
  it("una sola conversación por par, visible para ambos con no leídos", async () => {
    const a = await createUser(["CLIPPER"]);
    const b = await createUser(["CLIPPER"]);
    const c1 = await startDirectConversation({ actorId: a.id, targetId: b.id });
    const c2 = await startDirectConversation({ actorId: b.id, targetId: a.id });
    expect(c2.id).toBe(c1.id);
    expect(c1.kind).toBe("DIRECT");

    await sendMessage({ conversationId: c1.id, senderId: a.id, side: "CLIPPER", body: "¡Hola!" });
    expect(await unreadMessagesCount(b.id, "CLIPPER")).toBe(1);
    expect(await unreadMessagesCount(a.id, "CLIPPER")).toBe(0);

    const inboxB = await listConversations(b.id, "CLIPPER");
    expect(inboxB).toHaveLength(1);
    expect(inboxB[0]).toMatchObject({ kind: "DIRECT", campaignTitle: null, unread: 1 });

    await markConversationRead(c1.id, b.id, "CLIPPER");
    expect(await unreadMessagesCount(b.id, "CLIPPER")).toBe(0);
    await sendMessage({
      conversationId: c1.id,
      senderId: b.id,
      side: "CLIPPER",
      body: "¿Qué tal?",
    });
    expect(await unreadMessagesCount(a.id, "CLIPPER")).toBe(1);

    const thread = await getConversation(c1.id, a.id, "CLIPPER");
    expect(thread.otherClipperId).toBe(b.id);
    expect(thread.canSend).toBe(true);
    expect(thread.messages.map((m) => m.mine)).toEqual([true, false]);
  });

  it("no se escribe a uno mismo, a no cliperos ni a ocultos; los ajenos no entran", async () => {
    const a = await createUser(["CLIPPER"]);
    const hidden = await createUser(["CLIPPER"]);
    const adv = await createUser(["ADVERTISER"]);
    const intruder = await createUser(["CLIPPER"]);
    await db.user.update({ where: { id: hidden.id }, data: { showInRanking: false } });
    await expect(startDirectConversation({ actorId: a.id, targetId: a.id })).rejects.toBeInstanceOf(
      DomainError,
    );
    await expect(
      startDirectConversation({ actorId: a.id, targetId: adv.id }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      startDirectConversation({ actorId: a.id, targetId: hidden.id }),
    ).rejects.toBeInstanceOf(NotFoundError);

    const b = await createUser(["CLIPPER"]);
    const conv = await startDirectConversation({ actorId: a.id, targetId: b.id });
    await expect(getConversation(conv.id, intruder.id, "CLIPPER")).rejects.toBeInstanceOf(
      NotFoundError,
    );
    // El lado anunciante nunca ve conversaciones directas.
    await expect(getConversation(conv.id, a.id, "ADVERTISER")).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});
