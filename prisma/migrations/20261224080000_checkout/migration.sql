ALTER TABLE "Booking" ADD COLUMN "checkoutId" TEXT, ADD COLUMN "paymentIntentId" TEXT;
CREATE UNIQUE INDEX "Booking_checkoutId_key" ON "Booking"("checkoutId");
CREATE UNIQUE INDEX "Booking_paymentIntentId_key" ON "Booking"("paymentIntentId");
