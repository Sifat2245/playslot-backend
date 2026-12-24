UPDATE "Booking"
SET "status" = 'APPROVED', "expiresAt" = NULL, "updatedAt" = CURRENT_TIMESTAMP
WHERE "status" = 'PENDING'
  AND "payment" = 'PAID'
  AND "playerId" IS NOT NULL
  AND "slotKey" = "key"
  AND "paymentIntentId" IS NOT NULL
  AND "paidAt" IS NOT NULL;
