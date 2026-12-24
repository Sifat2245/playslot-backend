import { withTurf, inHours } from "../slots/calendar.js";
import { rollWindow } from "../slots/generate.js";
import { shift } from "../slots/time.js";
import { randomUUID } from "node:crypto";
import type { Turf } from "../../../generated/prisma/client.js";
import { getPrisma } from "../../../lib/prisma.js";
import { HttpError } from "../../../shared/httpError.js";
import { parseVenue } from "./turfs.input.js";
import { prepareImages } from "./turfs.images.js";

export function listing(turf: Turf) {
  return {
    ...turf,
    rating: 0,
    active: turf.status === "ACTIVE",
    suspended: turf.status === "SUSPENDED",
    review:
      turf.status === "DRAFT"
        ? "activation"
        : turf.deactivationRequested
          ? "deactivation"
          : undefined,
  };
}

export async function getMyTurfs(ownerId: string) {
  const turfs = await getPrisma().turf.findMany({
    where: { ownerId },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
  });

  return turfs.map(listing);
}

export async function createTurf(ownerId: string, input: unknown) {
  const { photos, ...details } = parseVenue(input);
  const images = await prepareImages(photos);
  const name = details.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const turf = await getPrisma().turf.create({
    data: {
      ...details,
      slug: (name || "turf") + "-" + randomUUID().slice(0, 12),
      owner: { connect: { id: ownerId, role: "OWNER", status: "ACTIVE" } },
      status: "DRAFT",
      photos: images.photos,
      images: { create: images.create },
    },
  });

  return listing(turf);
}

export async function ownedTurf(ownerId: string, id: string) {
  if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))
    throw new HttpError(404, "Turf not found.");

  const turf = await getPrisma().turf.findUnique({ where: { id, ownerId } });
  if (!turf) throw new HttpError(404, "Turf not found.");

  return turf;
}

export async function editTurf(ownerId: string, id: string, input: unknown) {
  const current = await ownedTurf(ownerId, id);
  const { photos, ...details } = parseVenue(input);
  const images = await prepareImages(photos, current.photos);

  return withTurf(ownerId, id, async (tx, locked, now) => {
    if (locked.updatedAt.getTime() !== current.updatedAt.getTime())
      throw new HttpError(409, "Listing changed. Refresh and try again.");
    const changed =
      locked.open !== details.open ||
      locked.close !== details.close ||
      locked.days.join() !== details.days.join() ||
      locked.duration !== details.duration ||
      locked.horizon !== details.horizon;

    if (changed) {
      const protectedSlots = await tx.slot.findMany({
        where: {
          turfId: id,
          key: { gt: now },
          OR: [
            { booking: { isNot: null } },
            { reason: { not: null } },
            { price: { not: null } },
          ],
        },
      });
      const end = shift(now.slice(0, 10), details.horizon);
      if (
        protectedSlots.some(
          (s) =>
            s.key.slice(0, 10) >= end || !inHours(details, s.key, s.duration),
        )
      )
        throw new HttpError(
          409,
          "The schedule would exclude a booking, blocked slot or custom price.",
        );
      await tx.slot.deleteMany({
        where: {
          turfId: id,
          key: { gt: now },
          booking: null,
          reason: null,
          price: null,
        },
      });
    }
    const turf = await tx.turf.update({
      where: { ownerId, id, updatedAt: current.updatedAt },
      data: {
        ...details,
        generatedThrough: changed ? null : locked.generatedThrough,
        photos: images.photos,
        images: {
          deleteMany: { id: { in: images.remove } },
          create: images.create,
        },
      },
    });

    if (changed) await rollWindow(tx, turf, now);
    return listing(turf);
  });
}

export async function requestDeactivation(ownerId: string, id: string) {
  await ownedTurf(ownerId, id);
  const result = await getPrisma().turf.updateMany({
    where: { ownerId, id, status: "ACTIVE", deactivationRequested: false },
    data: { deactivationRequested: true },
  });

  if (!result.count)
    throw new HttpError(409, "Deactivation is unavailable for this turf.");
}

export async function deleteTurf(ownerId: string, id: string) {
  const current = await ownedTurf(ownerId, id);
  if (await getPrisma().booking.count({ where: { turfId: id } }))
    throw new HttpError(
      409,
      "This turf has booking history. Request deactivation instead.",
    );
  const result = await getPrisma().turf.deleteMany({
    where: {
      ownerId,
      id,
      updatedAt: current.updatedAt,
      bookings: { none: {} },
      status: { not: "SUSPENDED" },
    },
  });

  if (!result.count)
    throw new HttpError(409, "This turf cannot be removed. Check its status.");
}
