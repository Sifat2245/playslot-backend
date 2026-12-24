import type { Turf } from "../../../generated/prisma/client.js";
import { getPrisma } from "../../../lib/prisma.js";
import { HttpError } from "../../../shared/httpError.js";
import { ensureWindow } from "../../owner/slots/generate.js";
import { localTime, shift, priceFor } from "../../owner/slots/time.js";
import { checkId } from "../../owner/slots/calendar.js";

const visible = {
  status: "ACTIVE",
  owner: { role: "OWNER", status: "ACTIVE" },
} as const;
const contact = { owner: { select: { name: true, businessPhone: true } } };

export function publicPhoto(path: string) {
  return path.replace(
    "/backend/api/v1/turf-images/",
    "/backend/api/v1/turfs/images/",
  );
}

async function publicTurf(
  t: Turf & { owner: { name: string; businessPhone: string | null } },
  detail: boolean,
) {
  await ensureWindow(t);
  const now = localTime();
  const end = shift(now.slice(0, 10), t.horizon);
  const rows = await getPrisma().slot.findMany({
    where: {
      turfId: t.id,
      turf: visible,
      key: { gt: now, lt: end },
      ...(detail ? {} : { reason: null, booking: null }),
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
  if (detail)
    rows.forEach((s, i) =>
      (schedule[s.key.slice(0, 10)] ??= []).push(slots[i]!),
    );

  return {
    id: t.id,
    name: t.name,
    slug: t.slug,
    description: t.description,
    image: publicPhoto(t.photos[0]!),
    gallery: detail ? t.photos.slice(1).map(publicPhoto) : [],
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
    slots: detail
      ? (Object.values(schedule).find((group) =>
          group.some((s) => s.available),
        ) ?? [])
      : Array.from(new Map(slots.map((slot) => [slot.time, slot])).values()),
    schedule: detail ? schedule : undefined,
    lastDate: shift(end, -1),
  };
}

export async function getTurfs() {
  const turfs = await getPrisma().turf.findMany({
    where: visible,
    include: contact,
    orderBy: { createdAt: "desc" },
  });
  return Promise.all(turfs.map((t) => publicTurf(t, false)));
}

export async function getTurf(slug: string) {
  const turf = await getPrisma().turf.findUnique({
    where: { slug, ...visible },
    include: contact,
  });
  if (!turf) throw new HttpError(404, "Turf not found.");
  return publicTurf(turf, true);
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
