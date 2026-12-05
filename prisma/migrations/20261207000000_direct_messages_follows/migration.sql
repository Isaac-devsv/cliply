-- CreateEnum
CREATE TYPE "ConversationKind" AS ENUM ('CAMPAIGN', 'DIRECT');

-- AlterTable
ALTER TABLE "Conversation" ADD COLUMN     "directKey" TEXT,
ADD COLUMN     "kind" "ConversationKind" NOT NULL DEFAULT 'CAMPAIGN',
ADD COLUMN     "peerId" TEXT,
ADD COLUMN     "peerLastReadAt" TIMESTAMP(3),
ALTER COLUMN "campaignId" DROP NOT NULL,
ALTER COLUMN "advertiserId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "ClipperFollow" (
    "followerId" TEXT NOT NULL,
    "clipperId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClipperFollow_pkey" PRIMARY KEY ("followerId","clipperId")
);

-- CreateIndex
CREATE INDEX "ClipperFollow_clipperId_idx" ON "ClipperFollow"("clipperId");

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_directKey_key" ON "Conversation"("directKey");

-- CreateIndex
CREATE INDEX "Conversation_peerId_lastMessageAt_idx" ON "Conversation"("peerId", "lastMessageAt");

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_peerId_fkey" FOREIGN KEY ("peerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClipperFollow" ADD CONSTRAINT "ClipperFollow_followerId_fkey" FOREIGN KEY ("followerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClipperFollow" ADD CONSTRAINT "ClipperFollow_clipperId_fkey" FOREIGN KEY ("clipperId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Cada tipo de conversación trae sus campos; nadie se sigue a sí mismo.
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_kind_fields" CHECK (
  ("kind" = 'CAMPAIGN' AND "campaignId" IS NOT NULL AND "advertiserId" IS NOT NULL AND "peerId" IS NULL)
  OR ("kind" = 'DIRECT' AND "campaignId" IS NULL AND "peerId" IS NOT NULL AND "directKey" IS NOT NULL AND "clipperId" COLLATE "C" < "peerId" COLLATE "C")
);
ALTER TABLE "ClipperFollow" ADD CONSTRAINT "ClipperFollow_not_self" CHECK ("followerId" <> "clipperId");
