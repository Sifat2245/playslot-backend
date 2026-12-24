import {
  BookingStatus,
  PaymentStatus,
  type Prisma,
} from "../../generated/prisma/client.js";
import { getPrisma } from "../../lib/prisma.js";
import { HttpError } from "../../shared/httpError.js";
import { bookingRow } from "../shared/bookings/booking-row.js";
import { publicPhoto } from "../public/turfs/turfs.service.js";
import { localTime, validDate, shift } from "../owner/slots/time.js";

export const details = {
  turf: {
    select: {
      slug: true,
      photos: true,
      address: true,
      city: true,
      area: true,
      phone: true,
      status: true,
      owner: { select: { name: true, businessPhone: true, status: true } },
    },
  },
} satisfies Prisma.BookingInclude;

export function playerRow(
  row: Prisma.BookingGetPayload<{ include: typeof details }>,
) {
  const { turf } = row;
  const b = bookingRow(row);
  const listed = turf.status === "ACTIVE" && turf.owner.status === "ACTIVE";
  return {
    id: b.id,
    venue: b.venue,
    sport: b.sport,
    slug: listed ? turf.slug : null,
    image:
      listed && turf.photos[0]
        ? publicPhoto(turf.photos[0])
        : "/banner/banner-bg.jpg",
    address: [turf.address, turf.area, turf.city].filter(Boolean).join(", "),
    owner: {
      name: turf.owner.name,
      phone: turf.phone || turf.owner.businessPhone || "",
    },
    date: b.date,
    start: b.start,
    duration: b.duration,
    amount: b.amount,
    status: b.status,
    payment: b.payment,
    reason: b.reason,
    transactionId: b.transaction,
    paymentDate: b.paidOn,
    method: b.method,
    expiresAt: row.expiresAt,
  };
}

export async function paymentTotals(playerId: string) {
  const totals = await getPrisma().booking.groupBy({
    by: ["payment"],
    where: {
      playerId,
      paidAt: { not: null },
      payment: { in: ["PAID", "REFUND_PENDING", "REFUNDED"] },
    },
    _sum: { amount: true },
    _count: true,
  });
  const refunded =
    totals.find((t) => t.payment === "REFUNDED")?._sum.amount ?? 0;
  return {
    successful: totals.reduce((n, t) => n + t._count, 0),
    spent: totals.reduce((n, t) => n + (t._sum.amount ?? 0), 0) - refunded,
    refunded,
  };
}

const text = (value: unknown) =>
  typeof value === "string" ? value.trim() : "";

export async function history(
  playerId: string,
  query: Record<string, unknown>,
  payments: boolean,
) {
  const db = getPrisma();
  const where: Prisma.BookingWhereInput = { playerId };
  const q = text(query.q).replace(/^#/, "");
  const status = text(query.status).toUpperCase().replace(" ", "_");
  const from = query.from ? validDate(query.from) : undefined;
  const until = query.to ? shift(validDate(query.to), 1) : undefined;
  const direction = query.sort === "oldest" ? "asc" : "desc";
  const search = { contains: q, mode: "insensitive" as const };

  if (payments) {
    where.paidAt = {
      not: null,
      gte: from ? new Date(from + "T00:00:00+06:00") : undefined,
      lt: until ? new Date(until + "T00:00:00+06:00") : undefined,
    };
    if (q) where.OR = [{ paymentIntentId: search }, { id: search }];
    if (Object.hasOwn(PaymentStatus, status))
      where.payment = PaymentStatus[status as PaymentStatus];
  } else {
    where.key = { gte: from, lt: until };
    if (q) where.OR = [{ id: search }, { venue: search }];
    if (status === "UPCOMING") {
      where.status = "APPROVED";
      where.key.gt = localTime();
    } else if (Object.hasOwn(BookingStatus, status))
      where.status = BookingStatus[status as BookingStatus];
  }

  const total = await db.booking.count({ where });
  const limit = 8;
  const pages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(
    pages,
    Math.max(1, Math.floor(Number(query.page)) || 1),
  );
  const rows = await db.booking.findMany({
    where,
    include: details,
    skip: (page - 1) * limit,
    take: limit,
    orderBy: [
      payments ? { paidAt: direction } : { key: direction },
      { id: direction },
    ],
  });
  return { items: rows.map(playerRow), total, limit, page, pages };
}

export async function paymentReceipt(playerId: string, transaction: string) {
  const row = await getPrisma().booking.findFirst({
    where: {
      playerId,
      paymentIntentId: transaction,
      paidAt: { not: null },
      payment: { in: ["PAID", "REFUND_PENDING", "REFUNDED"] },
    },
    include: details,
  });
  if (!row) throw new HttpError(404, "Receipt unavailable.");
  return playerRow(row);
}
