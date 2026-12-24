-- CreateEnum
CREATE TYPE "TurfStatus" AS ENUM ('DRAFT', 'ACTIVE', 'INACTIVE', 'SUSPENDED');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "blockNotes" VARCHAR(600),
ADD COLUMN     "blockReason" VARCHAR(160);

-- CreateTable
CREATE TABLE "Turf" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "sport" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "open" VARCHAR(5) NOT NULL,
    "close" VARCHAR(5) NOT NULL,
    "photos" TEXT[],
    "amenities" TEXT[],
    "status" "TurfStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Turf_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Turf_slug_key" ON "Turf"("slug");

-- CreateIndex
CREATE INDEX "Turf_ownerId_status_idx" ON "Turf"("ownerId", "status");

-- CreateIndex
CREATE INDEX "Turf_createdAt_idx" ON "Turf"("createdAt");

-- AddForeignKey
ALTER TABLE "Turf" ADD CONSTRAINT "Turf_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

