-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('PENDING', 'APPROVED', 'COMPLETED', 'CANCELLED', 'REJECTED');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('UNPAID', 'PROCESSING', 'PAID', 'FAILED', 'REFUND_PENDING', 'REFUNDED');

-- AlterTable
ALTER TABLE "Turf" ADD COLUMN     "generatedThrough" VARCHAR(10);

-- CreateTable
CREATE TABLE "Booking" (
    "id" TEXT NOT NULL,
    "turfId" UUID NOT NULL,
    "key" VARCHAR(16) NOT NULL,
    "slotKey" VARCHAR(16),
    "createdBy" UUID NOT NULL,
    "name" VARCHAR(70) NOT NULL,
    "phone" VARCHAR(25) NOT NULL,
    "venue" TEXT NOT NULL,
    "sport" TEXT NOT NULL,
    "duration" INTEGER NOT NULL,
    "amount" INTEGER NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'APPROVED',
    "reason" TEXT,
    "payment" "PaymentStatus" NOT NULL DEFAULT 'UNPAID',
    "method" TEXT,
    "paidBy" UUID,
    "paidAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Booking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Slot" (
    "turfId" UUID NOT NULL,
    "key" VARCHAR(16) NOT NULL,
    "duration" INTEGER NOT NULL,
    "price" INTEGER,
    "reason" VARCHAR(150),

    CONSTRAINT "Slot_pkey" PRIMARY KEY ("turfId","key")
);

-- CreateIndex
CREATE INDEX "Booking_turfId_key_idx" ON "Booking"("turfId", "key");

-- CreateIndex
CREATE INDEX "Booking_createdAt_idx" ON "Booking"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Booking_turfId_slotKey_key" ON "Booking"("turfId", "slotKey");

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_turfId_fkey" FOREIGN KEY ("turfId") REFERENCES "Turf"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_turfId_slotKey_fkey" FOREIGN KEY ("turfId", "slotKey") REFERENCES "Slot"("turfId", "key") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Slot" ADD CONSTRAINT "Slot_turfId_fkey" FOREIGN KEY ("turfId") REFERENCES "Turf"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Slot" ADD CONSTRAINT "slot_values" CHECK ("duration" > 0 AND ("price" IS NULL OR "price" > 0));
ALTER TABLE "Booking" ADD CONSTRAINT "booking_values" CHECK ("duration" > 0 AND "amount" > 0 AND ("slotKey" IS NULL OR "key" = "slotKey"));
