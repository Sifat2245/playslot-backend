import { reserveSlot } from "../../shared/bookings/reserve-slot.js";
import {
  BookingStatus,
  PaymentStatus,
  type Prisma,
} from "../../../generated/prisma/client.js";
import { getPrisma } from "../../../lib/prisma.js";
import { HttpError } from "../../../shared/httpError.js";
import { bookingRow } from "../../shared/bookings/booking-row.js";
import { withTurf, checkId } from "../slots/calendar.js";
import { slotKey, validDate } from "../slots/time.js";

export function bookForPlayer(ownerId: string, body: Record<string, unknown>) {
  const { id, name, phone, paid, cash } = body;
  checkId(id);
  const key = slotKey(body.key);

  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 70 ||
    typeof phone !== "string" ||
    !/^\+?[\d ()-]{7,25}$/.test(phone) ||
    !/^\d{7,15}$/.test(phone.replace(/\D/g, ""))
  )
    throw new HttpError(400, "Enter a player name and valid phone number.");

  if (
    typeof paid !== "boolean" ||
    (cash !== undefined && typeof cash !== "boolean")
  )
    throw new HttpError(400, "Choose the payment method.");

  return withTurf(ownerId, id, async (tx, turf, now) => {
    const reservation = await reserveSlot(tx, turf, now, key, body);

    const booking = await tx.booking.create({
      data: {
        ...reservation,
        createdBy: ownerId,
        name: name.trim(),
        phone: phone.trim(),
        payment: paid ? "PAID" : "UNPAID",
        method: paid ? (cash ? "Cash" : "Offline") : null,
        paidAt: paid ? new Date() : null,
        paidBy: paid ? ownerId : null,
      },
    });

    return bookingRow(booking);
  });
}

export async function getBookings(
  ownerId: string,
  query: Record<string, unknown>,
) {
  const q = String(query.q ?? "")
    .trim()
    .replace(/^#/, "");
  const search = { contains: q, mode: "insensitive" as const };
  const where: Prisma.BookingWhereInput = { turf: { ownerId } };
  if (query.turf) {
    checkId(query.turf);
    where.turfId = query.turf;
  }
  if (query.date) where.key = { startsWith: validDate(query.date) };
  if (q) where.OR = [{ id: search }, { name: search }, { phone: search }];
  const status = String(query.status).toUpperCase();
  const payment = String(query.payment).replace(" ", "_").toUpperCase();
  if (Object.hasOwn(BookingStatus, status))
    where.status = BookingStatus[status as BookingStatus];
  if (Object.hasOwn(PaymentStatus, payment))
    where.payment = PaymentStatus[payment as PaymentStatus];

  const db = getPrisma();
  const total = await db.booking.count({ where });
  const pages = Math.max(1, Math.ceil(total / 8));
  const page = Math.min(
    pages,
    Math.max(1, Math.floor(Number(query.page)) || 1),
  );
  const rows = await db.booking.findMany({
    where,
    skip: (page - 1) * 8,
    take: 8,
    orderBy: [{ key: query.sort === "oldest" ? "asc" : "desc" }, { id: "asc" }],
  });
  return { items: rows.map(bookingRow), total, page, pages };
}

export async function updateBooking(
  ownerId: string,
  id: string,
  body: Record<string, unknown>,
) {
  const where: Prisma.BookingWhereInput = { id, turf: { ownerId } };
  let data: Prisma.BookingUncheckedUpdateManyInput;

  switch (body.action) {
    case "record-payment":
      where.playerId = null;
      where.checkoutId = null;
      where.payment = "UNPAID";
      where.status = { in: ["APPROVED", "COMPLETED"] };
      data = {
        payment: "PAID",
        paidBy: ownerId,
        paidAt: new Date(),
        method: body.cash === true ? "Cash" : "Offline",
      };
      break;
    case "complete":
      where.status = "APPROVED";
      data = { status: "COMPLETED" };
      break;
    case "approve":
      where.status = "PENDING";
      where.payment = "PAID";
      data = { status: "APPROVED" };
      break;
    case "reject":
      if (
        typeof body.reason !== "string" ||
        !body.reason.trim() ||
        body.reason.length > 150
      )
        throw new HttpError(400, "Enter a rejection reason.");
      where.status = "PENDING";
      where.payment = "PAID";
      data = {
        status: "REJECTED",
        reason: body.reason.trim(),
        payment: "REFUND_PENDING",
        slotKey: null,
      };
      break;
    default:
      throw new HttpError(400, "Invalid booking action.");
  }

  const result = await getPrisma().booking.updateMany({ where, data });
  if (!result.count)
    throw new HttpError(
      409,
      "Booking action unavailable. Refresh and try again.",
    );
}
