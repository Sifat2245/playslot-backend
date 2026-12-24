-- CreateEnum
CREATE TYPE "UserAccessAction" AS ENUM ('ROLE_CHANGED', 'BLOCKED', 'UNBLOCKED');

-- CreateTable
CREATE TABLE "UserAccessLog" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "adminId" UUID NOT NULL,
    "adminName" VARCHAR(100) NOT NULL,
    "action" "UserAccessAction" NOT NULL,
    "previousRole" "Role" NOT NULL,
    "newRole" "Role" NOT NULL,
    "reason" VARCHAR(160),
    "notes" VARCHAR(600),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserAccessLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UserAccessLog_userId_createdAt_idx" ON "UserAccessLog"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "UserAccessLog" ADD CONSTRAINT "UserAccessLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

