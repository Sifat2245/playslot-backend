CREATE TYPE "AuthProvider" AS ENUM ('EMAIL', 'GOOGLE');

ALTER TABLE "User"
  ALTER COLUMN "passwordHash" DROP NOT NULL,
  ADD COLUMN "provider" "AuthProvider" NOT NULL DEFAULT 'EMAIL',
  ADD COLUMN "googleId" TEXT,
  ADD CONSTRAINT "User_sign_in_method" CHECK (
    ("provider" = 'EMAIL' AND "passwordHash" IS NOT NULL AND "googleId" IS NULL)
    OR ("provider" = 'GOOGLE' AND "passwordHash" IS NULL AND "googleId" IS NOT NULL)
  );

CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");
