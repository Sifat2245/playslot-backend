import type { Role } from "../../../generated/prisma/enums.js";
import { getPrisma } from "../../../lib/prisma.js";
import { HttpError } from "../../../shared/httpError.js";
import { bookingRow } from "../bookings/booking-row.js";

export async function receiptBooking(
  user: { id: string; role: Role },
  transaction: string,
) {
  const scope =
    user.role === "ADMIN"
      ? {}
      : user.role === "OWNER"
        ? { turf: { ownerId: user.id } }
        : { playerId: user.id };

  const reference = transaction.startsWith("OFF-")
    ? { id: transaction.slice(4), paymentIntentId: null }
    : { paymentIntentId: transaction };

  const row = await getPrisma().booking.findFirst({
    where: {
      ...scope,
      ...reference,
      paidAt: { not: null },
      payment: { in: ["PAID", "REFUND_PENDING", "REFUNDED"] },
    },
  });

  if (!row) throw new HttpError(404, "Receipt unavailable.");

  return bookingRow(row);
}
