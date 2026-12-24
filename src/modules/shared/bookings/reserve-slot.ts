import { randomUUID } from "node:crypto";
import type { Turf } from "../../../generated/prisma/client.js";
import { HttpError } from "../../../shared/httpError.js";
import { type Tx, checkWindow, inHours } from "../../owner/slots/calendar.js";
import { rollWindow } from "../../owner/slots/generate.js";
import { priceFor } from "../../owner/slots/time.js";

// Call inside withTurf so availability and booking creation share one lock.
export async function reserveSlot(
  tx: Tx,
  turf: Turf,
  now: string,
  key: string,
  body: Record<string, unknown>,
) {
  const id = turf.id;

  if (turf.status !== "ACTIVE")
    throw new HttpError(409, "Only active turfs can accept bookings.");
  checkWindow(turf, key, now);
  await rollWindow(tx, turf, now);

  const slot = await tx.slot.findUnique({
    where: { turfId_key: { turfId: id, key } },
    include: { booking: true },
  });
  if (
    !slot ||
    slot.reason ||
    slot.booking ||
    !inHours(turf, key, slot.duration)
  )
    throw new HttpError(409, "This slot is no longer available.");

  const amount = slot.price ?? priceFor(turf.price, slot.duration);
  if (amount !== body.price || slot.duration !== body.duration)
    throw new HttpError(
      409,
      "The schedule or price changed. Review the slot again.",
    );

  return {
    id: "BK-" + randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase(),
    turfId: id,
    key,
    slotKey: key,
    venue: turf.name,
    sport: turf.sport,
    duration: slot.duration,
    amount,
  };
}
