import { getPrisma } from "../../../lib/prisma.js";
import { HttpError } from "../../../shared/httpError.js";
import { bookingRow } from "../../shared/bookings/booking-row.js";
import { parseHours } from "../turfs/turfs.input.js";
import {
  checkId,
  checkWindow,
  inHours,
  overlaps,
  withTurf,
} from "./calendar.js";
import { ensureWindow, fillSlots, rollWindow } from "./generate.js";
import { minutes, priceFor, shift, slotKey, validDate } from "./time.js";

export async function getSlots(ownerId: string, id: string, value: unknown) {
  checkId(id);
  const date = validDate(value);
  const db = getPrisma();
  const turf = await db.turf.findUnique({ where: { id, ownerId } });
  if (!turf) throw new HttpError(404, "Turf not found.");
  await ensureWindow(turf);

  const rows = await db.slot.findMany({
    where: {
      turfId: id,
      turf: { ownerId },
      key: { gte: date, lt: shift(date, 7) },
    },
    include: { booking: true },
    orderBy: { key: "asc" },
  });
  return Object.fromEntries(
    rows.map((s) => [
      s.key,
      {
        key: s.key,
        duration: s.duration,
        price: s.price ?? priceFor(turf.price, s.duration),
        reason: s.reason ?? undefined,
        booking: s.booking ? bookingRow(s.booking) : undefined,
      },
    ]),
  );
}

export function generateSlots(
  ownerId: string,
  id: string,
  body: Record<string, unknown>,
) {
  const hours = parseHours(body);
  return withTurf(ownerId, id, async (tx, turf, now) => {
    await rollWindow(tx, turf, now);
    const count = await fillSlots(tx, turf, now, hours, now.slice(0, 10), true);
    await tx.turf.update({ where: { id }, data: { duration: hours.duration } });
    return `Schedule updated. ${count} available slots generated.`;
  });
}

export function changeSlot(
  ownerId: string,
  id: string,
  action: "create" | "edit" | "remove" | "unblock",
  body: Record<string, unknown>,
) {
  const key = slotKey(body.key);
  const price = body.price;
  return withTurf(ownerId, id, async (tx, turf, now) => {
    checkWindow(turf, key, now);
    await rollWindow(tx, turf, now);
    const where = { turfId_key: { turfId: id, key } };
    const slot = await tx.slot.findUnique({
      where,
      include: { booking: true },
    });
    if (slot?.booking)
      throw new HttpError(409, "Booked slots cannot be changed.");
    if (action === "create" ? !!slot : !slot)
      throw new HttpError(
        409,
        "Slot availability changed. Refresh the schedule.",
      );
    if (action === "unblock") {
      if (!slot?.reason) throw new HttpError(409, "This slot is not blocked.");
      await tx.slot.update({ where, data: { reason: null } });
      return "Slot unblocked.";
    }
    if (slot?.reason) throw new HttpError(409, "Unblock this slot first.");
    if (action === "remove") {
      await tx.slot.delete({ where });
      return "Slot removed.";
    }
    if (
      typeof price !== "number" ||
      !Number.isInteger(price) ||
      price < 1 ||
      price > 24000000
    )
      throw new HttpError(400, "Enter a valid slot price.");
    const duration = slot?.duration ?? turf.duration;
    const custom = price === priceFor(turf.price, duration) ? null : price;
    if (action === "edit") {
      await tx.slot.update({ where, data: { price: custom } });
      return "Slot updated.";
    }
    const day = key.slice(0, 10);
    const slots = await tx.slot.findMany({
      where: { turfId: id, key: { startsWith: day } },
    });
    if (
      !inHours(turf, key, duration) ||
      slots.some((s) => overlaps(minutes(key.slice(11)), duration, s))
    )
      throw new HttpError(409, "Choose an empty time within operating hours.");
    await tx.slot.create({
      data: { turfId: id, key, duration, price: custom },
    });
    return "Slot created.";
  });
}

export function blockSlots(
  ownerId: string,
  id: string,
  body: Record<string, unknown>,
) {
  const { keys, reason } = body;
  if (
    !Array.isArray(keys) ||
    !keys.length ||
    keys.length > 10080 ||
    typeof reason !== "string" ||
    !reason.trim() ||
    reason.length > 150
  )
    throw new HttpError(400, "Select slots and enter a blocking reason.");
  const selected = [...new Set(keys.map(slotKey))].sort();
  return withTurf(ownerId, id, async (tx, turf, now) => {
    for (const key of selected) checkWindow(turf, key, now);
    await rollWindow(tx, turf, now);
    const existing = await tx.slot.findMany({
      where: {
        turfId: id,
        key: {
          gte: selected[0]!.slice(0, 10),
          lt: shift(selected.at(-1)!.slice(0, 10), 1),
        },
      },
      include: { booking: { select: { id: true } } },
    });
    const byKey = new Map(existing.map((s) => [s.key, s]));
    const missing = [];
    for (const key of selected) {
      const slot = byKey.get(key);
      if (slot?.booking || slot?.reason)
        throw new HttpError(409, "Only free slots can be blocked.");
      if (!slot) {
        const day = key.slice(0, 10);
        const start = minutes(key.slice(11));
        if (
          !inHours(turf, key, turf.duration) ||
          (start - minutes(turf.open)) % turf.duration ||
          existing.some(
            (s) => s.key.startsWith(day) && overlaps(start, turf.duration, s),
          )
        )
          throw new HttpError(
            409,
            "Choose an empty slot within operating hours.",
          );
        missing.push({
          turfId: id,
          key,
          duration: turf.duration,
          reason: reason.trim(),
        });
      }
    }
    await tx.slot.updateMany({
      where: { turfId: id, key: { in: selected } },
      data: { reason: reason.trim() },
    });
    if (missing.length) await tx.slot.createMany({ data: missing });
    return selected.length === 1
      ? "Slot blocked."
      : `${selected.length} slots blocked.`;
  });
}
