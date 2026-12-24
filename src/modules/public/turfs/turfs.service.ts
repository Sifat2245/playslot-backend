import type { Turf } from "../../../generated/prisma/client.js";
import { getPrisma } from "../../../lib/prisma.js";
import { HttpError } from "../../../shared/httpError.js";
import { ensureWindow } from "../../owner/slots/generate.js";
import { localTime, shift, priceFor } from "../../owner/slots/time.js";
import { checkId } from "../../owner/slots/calendar.js";

import { directoryQuery, refreshCalendars, visible } from "./directory.js";

const contact = { owner: { select: { name: true, businessPhone: true } } };

export function publicPhoto(path: string) {
  return path.replace(
    "/backend/api/v1/turf-images/",
    "/backend/api/v1/turfs/images/",
  );
}

async function publicTurf(
  t: Turf & { owner: { name: string; businessPhone: string | null } },
) {
  await ensureWindow(t);
  const now = localTime();
  const end = shift(now.slice(0, 10), t.horizon);
  const rows = await getPrisma().slot.findMany({
    where: {
      turfId: t.id,
      turf: visible,
      key: { gt: now, lt: end },
    },
    select: {
      key: true,
      price: true,
      duration: true,
      reason: true,
      booking: { select: { status: true, expiresAt: true } },
    },
    orderBy: { key: "asc" },
  });

  const slots = rows.map((s) => ({
    time: s.key.slice(11),
    price: s.price ?? priceFor(t.price, s.duration),
    duration: s.duration,
    held: s.booking?.status === "PENDING" && s.booking.expiresAt !== null,
    available: !s.reason && !s.booking,
    blocked: !!s.reason,
  }));
  const schedule: Record<string, typeof slots> = {};
  rows.forEach((s, i) => (schedule[s.key.slice(0, 10)] ??= []).push(slots[i]!));

  return {
    id: t.id,
    name: t.name,
    slug: t.slug,
    description: t.description,
    image: publicPhoto(t.photos[0]!),
    gallery: t.photos.slice(1).map(publicPhoto),
    area: t.area,
    city: t.city,
    address: t.address,
    map: t.map,
    sport: t.sport,
    surface: t.surface,
    lengthM: t.lengthM,
    widthM: t.widthM,
    amenities: t.amenities,
    players: t.players,
    rating: 0,
    price: t.price,
    duration: t.duration,
    active: true,
    owner: {
      name: t.owner.name,
      phone: t.phone || t.owner.businessPhone || "",
    },
    slots:
      Object.values(schedule).find((group) => group.some((s) => s.available)) ??
      [],
    schedule,
    lastDate: shift(end, -1),
  };
}

export async function getTurfs(query: Record<string, unknown>) {
  const now = localTime();
  const {
    where,
    orderBy,
    available,
    page: requested,
    limit,
  } = directoryQuery(query, now);
  await refreshCalendars(now);

  return getPrisma().$transaction(
    async (tx) => {
      const total = await tx.turf.count({ where });
      const totalPages = Math.ceil(total / limit);
      const page = Math.min(requested, Math.max(1, totalPages));

      const rows = await tx.turf.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          slug: true,
          area: true,
          city: true,
          sport: true,
          surface: true,
          players: true,
          price: true,
          photos: true,
          slots: { where: available, take: 1, select: { key: true } },
        },
      });

      return {
        meta: { page, limit, total, totalPages },
        data: rows.map(({ photos, slots, ...turf }) => ({
          ...turf,
          image: publicPhoto(photos[0]!),
          rating: 0,
          available: slots.length > 0,
        })),
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}

export async function getTurf(slug: string) {
  const turf = await getPrisma().turf.findUnique({
    where: { slug, ...visible },
    include: contact,
  });
  if (!turf) throw new HttpError(404, "Turf not found.");
  return publicTurf(turf);
}

export async function getImage(id: string) {
  checkId(id);
  const image = await getPrisma().turfImage.findFirst({
    where: { id, turf: visible },
    select: { data: true },
  });
  if (!image) throw new HttpError(404, "Image not found.");
  return Buffer.from(image.data);
}
