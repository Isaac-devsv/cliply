import { db } from "@/lib/db";

/** Vacía las tablas del ledger. TRUNCATE no dispara los triggers de solo inserción. */
export async function resetLedger() {
  await db.$executeRawUnsafe(
    'TRUNCATE TABLE "LedgerEntry", "LedgerTransaction", "LedgerAccount" RESTART IDENTITY CASCADE',
  );
}

let seq = 0;
/** Id único y legible para entidades ficticias en los tests. */
export function uid(prefix: string) {
  seq += 1;
  return `${prefix}_${Date.now().toString(36)}_${seq}`;
}

/** Vacía todas las tablas de la aplicación (solo en la base de tests). */
export async function resetAll() {
  await db.$executeRawUnsafe(`TRUNCATE TABLE
    "LedgerEntry", "LedgerTransaction", "LedgerAccount",
    "FraudFlag", "Earning", "ViewSnapshot", "Submission", "Deposit", "Payout",
    "SupportMessage", "SupportTicket", "ChannelMessage", "ChannelMember", "Channel",
    "IdentityVerification", "Announcement", "ClipperFollow", "Message", "Conversation", "CampaignApplication", "AccessRequest",
    "Campaign", "SocialAccount", "ClipperProfile", "AdvertiserProfile",
    "AuditLog", "Session", "Account", "VerificationToken", "User"
    RESTART IDENTITY CASCADE`);
  // Los canales fijos de la comunidad los siembra la migración: se vuelven a crear.
  await db.$executeRawUnsafe(`INSERT INTO "Channel" ("id", "kind", "slug", "name", "readOnly") VALUES
    ('chan_campaign_feed', 'CAMPAIGN_FEED', 'anuncios-de-campana', 'Anuncios de campaña', true),
    ('chan_general', 'GENERAL', 'chat-general', 'Chat general', false),
    ('chan_newcomers', 'NEWCOMERS', 'hola-soy-nuevo', 'Hola, soy nuevo', false)
    ON CONFLICT ("slug") DO NOTHING`);
}

/** Aprueba la identidad de un usuario (atajo para tests que fondean o retiran). */
export async function approveIdentity(userId: string) {
  await db.identityVerification.create({
    data: {
      userId,
      status: "APPROVED",
      fullName: "Test",
      docType: "PASSPORT",
      docNumberEnc: "x",
      docLast4: "0000",
      birthDate: new Date("1990-01-01"),
      docFrontKey: "identity/x",
      selfieKey: "identity/x",
      reviewedAt: new Date(),
    },
  });
}

export async function createUser(roles: ("ADVERTISER" | "CLIPPER" | "ADMIN")[]) {
  const id = uid("usr");
  return db.user.create({
    data: {
      id,
      email: `${id}@test.local`,
      name: "Test",
      roles,
      onboardedAt: new Date(),
      ...(roles.includes("ADVERTISER")
        ? { advertiserProfile: { create: { companyName: "Empresa", vertical: "BRAND" } } }
        : {}),
      ...(roles.includes("CLIPPER") ? { clipperProfile: { create: {} } } : {}),
    },
  });
}
