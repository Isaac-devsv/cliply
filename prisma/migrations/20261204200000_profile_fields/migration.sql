-- Perfil público y privacidad.
ALTER TABLE "User" ADD COLUMN "publicCode" TEXT NOT NULL DEFAULT ('C' || lpad((floor(random() * 10000000))::int::text, 7, '0'));
ALTER TABLE "User" ADD COLUMN "bio" VARCHAR(280);
ALTER TABLE "User" ADD COLUMN "showInRanking" BOOLEAN NOT NULL DEFAULT true;
CREATE UNIQUE INDEX "User_publicCode_key" ON "User"("publicCode");
