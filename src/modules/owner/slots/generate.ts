import type { Turf, Prisma } from "../../../generated/prisma/client.js";
import { HttpError } from "../../../shared/httpError.js";
import { withTurf, overlaps, type Hours, type Tx } from "./calendar.js";
import { localTime, minutes, shift } from "./time.js";

const pad = (value: number) => String(value).padStart(2, "0");

export async function fillSlots(
  tx: Tx,
  turf: Turf,
  now: string,
  hours: Hours,
  first: string,
  replace: boolean,
) {
  if (
    hours.open < turf.open ||
    hours.close > turf.close ||
    hours.days.some((day) => !turf.days.includes(day))
  )
    throw new HttpError(
      400,
      "Choose days and times within the turf’s operating hours.",
    );

  const end = shift(now.slice(0, 10), turf.horizon);
  const existing = await tx.slot.findMany({
    where: { turfId: turf.id, key: { gte: first, lt: end } },
    select: {
      key: true,
      duration: true,
      reason: true,
      price: true,
      booking: { select: { id: true } },
    },
  });

  const busy = new Map<string, typeof existing>();
  const remove: string[] = [];
  const create: Prisma.SlotCreateManyInput[] = [];

  for (const slot of existing) {
    const date = slot.key.slice(0, 10);
    const start = minutes(slot.key.slice(11));
    if (
      replace &&
      slot.key > now &&
      !slot.booking &&
      !slot.reason &&
      slot.price === null &&
      hours.days.includes(new Date(date).getUTCDay()) &&
      start >= minutes(hours.open) &&
      start + slot.duration <= minutes(hours.close)
    ) {
      remove.push(slot.key);
      continue;
    }
    if (!busy.has(date)) busy.set(date, []);
    busy.get(date)!.push(slot);
  }

  for (let day = first; day < end; day = shift(day, 1)) {
    if (!hours.days.includes(new Date(day).getUTCDay())) continue;
    const taken = busy.get(day) ?? [];
    for (
      let start = minutes(hours.open);
      start + hours.duration <= minutes(hours.close);
      start += hours.duration
    ) {
      const key =
        day + "T" + pad(Math.floor(start / 60)) + ":" + pad(start % 60);
      if (
        key <= now ||
        taken.some((slot) => overlaps(start, hours.duration, slot))
      )
        continue;
      create.push({ turfId: turf.id, key, duration: hours.duration });
    }
  }

  for (let i = 0; i < remove.length; i += 5000)
    await tx.slot.deleteMany({
      where: { turfId: turf.id, key: { in: remove.slice(i, i + 5000) } },
    });
  for (let i = 0; i < create.length; i += 5000)
    await tx.slot.createMany({ data: create.slice(i, i + 5000) });

  return create.length;
}

export async function rollWindow(tx: Tx, turf: Turf, now: string) {
  const today = now.slice(0, 10);
  const end = shift(today, turf.horizon);
  if (turf.generatedThrough === end) return;
  const first =
    turf.generatedThrough && turf.generatedThrough > today
      ? turf.generatedThrough
      : today;
  if (first < end) await fillSlots(tx, turf, now, turf, first, false);
  await tx.turf.update({
    where: { id: turf.id },
    data: { generatedThrough: end, updatedAt: turf.updatedAt },
  });
  turf.generatedThrough = end;
}

export async function ensureWindow(turf: Turf) {
  if (turf.generatedThrough === shift(localTime().slice(0, 10), turf.horizon))
    return;
  await withTurf(turf.ownerId, turf.id, rollWindow);
}
