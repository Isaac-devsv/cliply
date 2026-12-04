import type { PrismaClient, SocialAccount } from "@prisma/client";
import { audit } from "@/lib/audit";
import { decrypt, encrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { mockOpenId, mockUser } from "@/lib/tiktok/mock";
import {
  TikTokApiError,
  type TikTokClient,
  type TikTokTokens,
  type TikTokUser,
} from "@/lib/tiktok/types";

/**
 * Cuentas de TikTok de los cliperos. Los tokens se guardan cifrados (AES-256-GCM) y
 * nunca se registran en logs. Un clipero tiene como máximo una cuenta de TikTok activa,
 * y una cuenta de TikTok solo puede estar vinculada a un clipero.
 */

const REFRESH_MARGIN_MS = 5 * 60_000;

export async function getActiveTikTokAccount(
  clipperId: string,
  client: PrismaClient = db,
): Promise<SocialAccount | null> {
  return client.socialAccount.findFirst({
    where: { clipperId, platform: "TIKTOK", status: "ACTIVE" },
    orderBy: { connectedAt: "desc" },
  });
}

async function upsertAccount(
  clipperId: string,
  user: TikTokUser,
  data: {
    accessTokenEnc: string;
    refreshTokenEnc: string | null;
    expiresAt: Date | null;
    refreshExpiresAt: Date | null;
    isMock: boolean;
  },
  client: PrismaClient,
): Promise<SocialAccount> {
  return client.$transaction(async (tx) => {
    const profile = await tx.clipperProfile.findUnique({ where: { userId: clipperId } });
    if (!profile) throw new DomainError("NO_PROFILE", "Completa tu perfil de clipero primero");

    const existing = await tx.socialAccount.findUnique({
      where: { platform_externalUserId: { platform: "TIKTOK", externalUserId: user.openId } },
    });
    if (existing && existing.clipperId !== clipperId && existing.status === "ACTIVE") {
      throw new DomainError(
        "ALREADY_LINKED",
        "Esta cuenta de TikTok ya está vinculada a otro clipero en Cliply",
      );
    }
    // Una sola cuenta activa por clipero: la anterior queda revocada.
    await tx.socialAccount.updateMany({
      where: {
        clipperId,
        platform: "TIKTOK",
        status: "ACTIVE",
        NOT: { externalUserId: user.openId },
      },
      data: { status: "REVOKED", accessTokenEnc: null, refreshTokenEnc: null },
    });
    const fields = {
      clipperId,
      username: user.username ?? user.displayName ?? user.openId,
      followerCount: user.followerCount ?? 0,
      status: "ACTIVE" as const,
      ...data,
    };
    const account = existing
      ? await tx.socialAccount.update({ where: { id: existing.id }, data: fields })
      : await tx.socialAccount.create({
          data: { platform: "TIKTOK", externalUserId: user.openId, ...fields },
        });
    await audit(
      {
        actorId: clipperId,
        action: "tiktok.connect",
        entity: "SocialAccount",
        entityId: account.id,
        data: { mock: data.isMock, username: account.username },
      },
      tx,
    );
    return account;
  });
}

/** Modo mock: crea una cuenta simulada y determinista para el clipero. */
export function connectMockAccount(clipperId: string, client: PrismaClient = db) {
  const openId = mockOpenId(clipperId);
  return upsertAccount(
    clipperId,
    mockUser(openId),
    {
      accessTokenEnc: encrypt(`mock:${openId}`),
      refreshTokenEnc: null,
      expiresAt: null,
      refreshExpiresAt: null,
      isMock: true,
    },
    client,
  );
}

const expiry = (seconds: number, now = Date.now()) => new Date(now + seconds * 1000);

/** Modo live: guarda la cuenta tras el callback de OAuth. */
export function saveLiveAccount(
  clipperId: string,
  tokens: TikTokTokens,
  user: TikTokUser,
  client: PrismaClient = db,
) {
  return upsertAccount(
    clipperId,
    user,
    {
      accessTokenEnc: encrypt(tokens.accessToken),
      refreshTokenEnc: encrypt(tokens.refreshToken),
      expiresAt: expiry(tokens.expiresIn),
      refreshExpiresAt: expiry(tokens.refreshExpiresIn),
      isMock: false,
    },
    client,
  );
}

/**
 * Devuelve un access token vigente; si está por vencer lo renueva y guarda el nuevo par
 * (TikTok rota el refresh token en cada renovación). Si la renovación falla, la cuenta
 * pasa a EXPIRED y el clipero debe reconectar.
 */
export async function getAccessToken(
  account: SocialAccount,
  tiktok: TikTokClient,
  client: PrismaClient = db,
): Promise<string> {
  if (account.status !== "ACTIVE" || !account.accessTokenEnc) {
    throw new DomainError("TIKTOK_DISCONNECTED", "Conecta tu cuenta de TikTok");
  }
  if (
    account.isMock ||
    !account.expiresAt ||
    account.expiresAt.getTime() - REFRESH_MARGIN_MS > Date.now()
  ) {
    return decrypt(account.accessTokenEnc);
  }
  try {
    if (!account.refreshTokenEnc) throw new TikTokApiError("invalid_grant", "Sin refresh token");
    const tokens = await tiktok.refresh(decrypt(account.refreshTokenEnc));
    await client.socialAccount.update({
      where: { id: account.id },
      data: {
        accessTokenEnc: encrypt(tokens.accessToken),
        refreshTokenEnc: encrypt(tokens.refreshToken),
        expiresAt: expiry(tokens.expiresIn),
        refreshExpiresAt: expiry(tokens.refreshExpiresIn),
      },
    });
    return tokens.accessToken;
  } catch (e) {
    if (e instanceof TikTokApiError) {
      await client.socialAccount.update({
        where: { id: account.id },
        data: { status: "EXPIRED", accessTokenEnc: null, refreshTokenEnc: null },
      });
      throw new DomainError(
        "TIKTOK_EXPIRED",
        "Tu conexión con TikTok venció. Vuelve a conectarla.",
      );
    }
    throw e;
  }
}

export async function disconnectTikTok(
  clipperId: string,
  tiktok: TikTokClient,
  client: PrismaClient = db,
): Promise<void> {
  const account = await getActiveTikTokAccount(clipperId, client);
  if (!account) return;
  if (!account.isMock && account.accessTokenEnc) {
    // Mejor esfuerzo: si TikTok no responde igual borramos los tokens locales.
    await tiktok.revoke(decrypt(account.accessTokenEnc)).catch(() => {});
  }
  await client.socialAccount.update({
    where: { id: account.id },
    data: { status: "REVOKED", accessTokenEnc: null, refreshTokenEnc: null },
  });
  await audit({
    actorId: clipperId,
    action: "tiktok.disconnect",
    entity: "SocialAccount",
    entityId: account.id,
  });
}
