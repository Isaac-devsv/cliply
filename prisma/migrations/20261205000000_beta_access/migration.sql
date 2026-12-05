-- Tipos de anunciante nuevos
ALTER TYPE "Vertical" ADD VALUE IF NOT EXISTS 'AGENCY';
ALTER TYPE "Vertical" ADD VALUE IF NOT EXISTS 'GOVERNMENT';
ALTER TYPE "Vertical" ADD VALUE IF NOT EXISTS 'POLITICAL';

CREATE TYPE "AccessRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "ApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "FiscalPersonType" AS ENUM ('NATURAL', 'COMPANY');

ALTER TABLE "AdvertiserProfile"
  ADD COLUMN "sector" TEXT,
  ADD COLUMN "pitch" VARCHAR(200),
  ADD COLUMN "socials" JSONB,
  ADD COLUMN "fiscalType" "FiscalPersonType",
  ADD COLUMN "fiscalDataEnc" TEXT,
  ADD COLUMN "fiscalCompletedAt" TIMESTAMP(3);

ALTER TABLE "ClipperProfile"
  ADD COLUMN "niches" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "birthDate" DATE,
  ADD COLUMN "birthCountry" TEXT,
  ADD COLUMN "tiktokHandle" TEXT,
  ADD COLUMN "socials" JSONB;

ALTER TABLE "Campaign"
  ADD COLUMN "politicalContent" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "confidential" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "publicTitle" TEXT,
  ADD COLUMN "publicBrief" TEXT;

CREATE TABLE "CampaignApplication" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "clipperId" TEXT NOT NULL,
  "message" VARCHAR(500),
  "status" "ApplicationStatus" NOT NULL DEFAULT 'PENDING',
  "decisionNote" VARCHAR(300),
  "decidedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CampaignApplication_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CampaignApplication_campaignId_clipperId_key" ON "CampaignApplication"("campaignId", "clipperId");
CREATE INDEX "CampaignApplication_campaignId_status_idx" ON "CampaignApplication"("campaignId", "status");
CREATE INDEX "CampaignApplication_clipperId_idx" ON "CampaignApplication"("clipperId");
ALTER TABLE "CampaignApplication" ADD CONSTRAINT "CampaignApplication_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CampaignApplication" ADD CONSTRAINT "CampaignApplication_clipperId_fkey" FOREIGN KEY ("clipperId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "AccessRequest" (
  "id" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "role" "Role" NOT NULL,
  "name" TEXT NOT NULL,
  "vertical" "Vertical",
  "companyName" TEXT,
  "sector" TEXT,
  "pitch" VARCHAR(200),
  "niches" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "tiktokHandle" TEXT,
  "socials" JSONB,
  "birthDate" DATE,
  "birthCountry" TEXT,
  "acceptedTermsAt" TIMESTAMP(3) NOT NULL,
  "status" "AccessRequestStatus" NOT NULL DEFAULT 'PENDING',
  "reviewNote" VARCHAR(500),
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "userId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AccessRequest_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AccessRequest_email_role_key" ON "AccessRequest"("email", "role");
CREATE INDEX "AccessRequest_status_idx" ON "AccessRequest"("status");
ALTER TABLE "AccessRequest" ADD CONSTRAINT "AccessRequest_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AccessRequest" ADD CONSTRAINT "AccessRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
