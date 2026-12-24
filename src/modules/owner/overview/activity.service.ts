import { getPrisma } from "../../../lib/prisma.js";
import { bookingRow } from "../../shared/bookings/booking-row.js";
import { localTime, shift } from "../slots/time.js";
import { ensureWindow } from "../slots/generate.js";

export async function getActivity(ownerId: string) {
  const db = getPrisma();
  const now = localTime();
  const today = now.slice(0, 10);
  const turfs = await db.turf.findMany({ where: { ownerId } });
  for (const turf of turfs) await ensureWindow(turf);

  const [rows, slots, day] = await Promise.all([
    db.booking.findMany({
      where: { turf: { ownerId } },
      orderBy: { createdAt: "desc" },
    }),
    db.slot.groupBy({
      by: ["turfId"],
      where: { turf: { ownerId }, key: { gte: today } },
      _count: true,
    }),
    db.slot.findMany({
      where: {
        turf: { ownerId, status: "ACTIVE" },
        key: { gte: today, lt: shift(today, 1) },
        reason: null,
      },
      select: { booking: { select: { id: true } } },
    }),
  ]);

  const stats: Record<
    string,
    { slotCount: number; revenue: number; protected: boolean }
  > = {};
  for (const turf of turfs)
    stats[turf.id] = {
      slotCount: slots.find((s) => s.turfId === turf.id)?._count ?? 0,
      revenue: 0,
      protected: false,
    };

  const counts: Record<string, number> = {
    Pending: 0,
    Approved: 0,
    Completed: 0,
    Cancelled: 0,
    Rejected: 0,
  };
  const bookings = rows.map(bookingRow);
  const income = [];
  for (const b of bookings) {
    counts[b.status] = (counts[b.status] ?? 0) + 1;
    const stat = stats[b.turfId];
    if (!stat) continue;
    stat.protected = true;
    if (b.payment === "Paid" && ["Approved", "Completed"].includes(b.status)) {
      stat.revenue += b.amount;
      income.push({ date: b.paidOn, amount: b.amount });
    }
  }

  return {
    today,
    stats,
    counts,
    income,
    occupancy: day.length
      ? Math.round((day.filter((s) => s.booking).length * 100) / day.length)
      : 0,
    recent: bookings.filter((b) => b.status === "Pending").slice(0, 5),
    schedule: bookings
      .filter((b) => b.date === today)
      .sort((a, b) => a.start.localeCompare(b.start)),
  };
}
