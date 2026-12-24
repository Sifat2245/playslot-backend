import { getPrisma } from "../../../lib/prisma.js";
import { bookingRow } from "./booking-row.js";

export async function activity(ownerId?: string) {
  const rows = await getPrisma().booking.findMany({
    where: ownerId ? { turf: { ownerId } } : {},
    orderBy: { createdAt: "desc" },
    include: {
      turf: {
        select: {
          owner: { select: { id: true, name: true, email: true, phone: true } },
        },
      },
    },
  });

  const bookings = rows.map((row) => ({
    ...bookingRow(row),
    owner: row.turf.owner,
  }));

  const payments = bookings
    .filter((row) => row.transaction || (ownerId && row.payment === "Unpaid"))
    .sort((a, b) =>
      (b.paidOn || b.created).localeCompare(a.paidOn || a.created),
    );

  return { bookings, payments };
}

export type Data = Awaited<ReturnType<typeof activity>>;
export type Activity = Data["bookings"][number];
export const sum = (rows: Activity[]) =>
  rows.reduce((total, row) => total + row.amount, 0);
export const volume = (rows: Activity[]) =>
  sum(
    rows.filter((row) =>
      ["Paid", "Refunded", "Refund pending"].includes(row.payment),
    ),
  );
