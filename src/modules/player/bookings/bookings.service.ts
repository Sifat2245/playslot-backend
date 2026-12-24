import { reconcile } from "../payments/payments.service.js";
import { getPrisma } from "../../../lib/prisma.js";
import { HttpError } from "../../../shared/httpError.js";
import { checkId, withTurf } from "../../owner/slots/calendar.js";
import { slotKey } from "../../owner/slots/time.js";
import { reserveSlot } from "../../shared/bookings/reserve-slot.js";

const fields = {
  id: true,
  turfId: true,
  venue: true,
  key: true,
  duration: true,
  amount: true,
  expiresAt: true,
  status: true,
  payment: true,
} as const;

export async function activeHold(playerId: string, turfId: unknown) {
  checkId(turfId);
  return getPrisma().booking.findFirst({
    where: {
      playerId,
      turfId,
      status: "PENDING",
      payment: "UNPAID",
      expiresAt: { gt: new Date() },
    },
    select: fields,
  });
}

export async function createBooking(
  playerId: string,
  body: Record<string, unknown>,
) {
  const { turfId, phone } = body;
  checkId(turfId);
  const key = slotKey(body.key);

  if (
    typeof phone !== "string" ||
    !/^\+?[\d ()-]{7,25}$/.test(phone) ||
    !/^\d{7,15}$/.test(phone.replace(/\D/g, ""))
  )
    throw new HttpError(400, "Enter a valid phone number.");

  const venue = await getPrisma().turf.findFirst({
    where: {
      id: turfId,
      status: "ACTIVE",
      owner: { role: "OWNER", status: "ACTIVE" },
    },
    select: { ownerId: true },
  });
  if (!venue) throw new HttpError(404, "This turf is unavailable.");

  return withTurf(venue.ownerId, turfId, async (tx, turf, now) => {
    const player = await tx.user.findUnique({
      where: { id: playerId, status: "ACTIVE", role: "PLAYER" },
      select: { name: true },
    });
    if (!player) throw new HttpError(403, "Sign in with a player account.");

    const existing = await tx.booking.findFirst({
      where: {
        playerId,
        turfId,
        status: "PENDING",
        payment: "UNPAID",
        expiresAt: { gt: new Date() },
      },
      select: fields,
    });
    if (existing) {
      if (existing.key === key) return existing;
      throw new HttpError(
        409,
        "Release your current hold before selecting another slot at this turf.",
      );
    }

    const reservation = await reserveSlot(tx, turf, now, key, body);
    const start = Date.parse(key + ":00+06:00");
    const expiresAt = new Date(Math.min(start, Date.now() + 5 * 60 * 1000));

    return tx.booking.create({
      data: {
        ...reservation,
        playerId,
        createdBy: playerId,
        name: player.name.slice(0, 70),
        phone: phone.trim(),
        status: "PENDING",
        payment: "UNPAID",
        expiresAt,
      },
      select: fields,
    });
  });
}

export async function releaseHold(playerId: string, id: string) {
  const where = {
    id,
    playerId,
    status: "PENDING",
    payment: "UNPAID",
    expiresAt: { gt: new Date() },
  } as const;
  const db = getPrisma();
  const booking = await db.booking.findFirst({
    where,
    select: { checkoutId: true },
  });
  if (booking?.checkoutId) {
    await reconcile(booking.checkoutId, true);

    const current = await db.booking.findUnique({
      where: { id, playerId },
      select: { status: true },
    });
    if (current?.status !== "CANCELLED")
      throw new HttpError(409, "Payment changed. Refresh your bookings.");
    return;
  }
  const result = await db.booking.updateMany({
    where: { ...where, checkoutId: null },
    data: {
      status: "CANCELLED",
      reason: "Released by player",
      slotKey: null,
      expiresAt: null,
    },
  });
  if (!result.count) throw new HttpError(409, "This hold is no longer active.");
}
