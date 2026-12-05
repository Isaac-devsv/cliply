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
    "IdentityVerification", "Announcement", "ClipperFollow", "Message", "Conversation", "CampaignApplication", "AccessRequest",
    "Campaign", "SocialAccount", "ClipperProfile", "AdvertiserProfile",
    "AuditLog", "Session", "Account", "VerificationToken", "User"
    RESTART IDENTITY CASCADE`);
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
