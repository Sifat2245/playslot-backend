-- AlterTable
ALTER TABLE "Turf" ADD COLUMN     "days" INTEGER[] DEFAULT ARRAY[0, 1, 2, 3, 4, 5, 6]::INTEGER[],
ADD COLUMN     "deactivationRequested" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "duration" INTEGER NOT NULL DEFAULT 60,
ADD COLUMN     "horizon" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'Outdoor',
ADD COLUMN     "lengthM" DOUBLE PRECISION NOT NULL DEFAULT 38,
ADD COLUMN     "map" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "phone" VARCHAR(25) NOT NULL DEFAULT '',
ADD COLUMN     "players" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "surface" TEXT NOT NULL DEFAULT 'Artificial turf',
ADD COLUMN     "widthM" DOUBLE PRECISION NOT NULL DEFAULT 22;

-- CreateTable
CREATE TABLE "TurfImage" (
    "id" UUID NOT NULL,
    "turfId" UUID NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "TurfImage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TurfImage_turfId_idx" ON "TurfImage"("turfId");

-- AddForeignKey
ALTER TABLE "TurfImage" ADD CONSTRAINT "TurfImage_turfId_fkey" FOREIGN KEY ("turfId") REFERENCES "Turf"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Match the existing seven-a-side seed listing.
UPDATE "Turf" SET "players" = 14, "lengthM" = 56, "widthM" = 36, "surface" = 'Hybrid grass'
WHERE "slug" = 'stadium-court-b3' AND "name" = 'Stadium Court B3';
