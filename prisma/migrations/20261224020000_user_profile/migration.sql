-- CreateEnum
CREATE TYPE "ProfileImageKind" AS ENUM ('AVATAR', 'LOGO');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "address" VARCHAR(160),
ADD COLUMN     "business" VARCHAR(90),
ADD COLUMN     "businessAddress" VARCHAR(180),
ADD COLUMN     "businessPhone" VARCHAR(25),
ADD COLUMN     "sports" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "ProfileImage" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "kind" "ProfileImageKind" NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "ProfileImage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProfileImage_userId_kind_key" ON "ProfileImage"("userId", "kind");

-- AddForeignKey
ALTER TABLE "ProfileImage" ADD CONSTRAINT "ProfileImage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

