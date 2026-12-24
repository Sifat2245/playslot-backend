ALTER TABLE "Booking"
  ADD COLUMN "playerId" UUID,
  ADD COLUMN "expiresAt" TIMESTAMPTZ(3),
  ADD CONSTRAINT "Booking_playerId_fkey" FOREIGN KEY ("playerId")
    REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Booking_playerId_createdAt_idx" ON "Booking"("playerId", "createdAt");
CREATE INDEX "Booking_expiresAt_idx" ON "Booking"("expiresAt");
