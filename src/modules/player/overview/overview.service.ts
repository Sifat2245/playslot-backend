import { getPrisma } from "../../../lib/prisma.js";
import { localTime } from "../../owner/slots/time.js";
import { details, playerRow, paymentTotals } from "../history.js";

export async function getOverview(playerId: string) {
  const bookings = getPrisma().booking;
  const future = {
    playerId,
    status: "APPROVED",
    key: { gt: localTime() },
  } as const;
  const played = { playerId, status: "COMPLETED" } as const;

  const [total, upcoming, completed, next, last, latest, totals] =
    await Promise.all([
      bookings.count({ where: { playerId } }),
      bookings.count({ where: future }),
      bookings.count({ where: played }),
      bookings.findFirst({
        where: future,
        orderBy: { key: "asc" },
        include: details,
      }),
      bookings.findFirst({
        where: played,
        orderBy: { key: "desc" },
        include: details,
      }),
      bookings.findMany({
        where: { playerId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 5,
        include: details,
      }),
      paymentTotals(playerId),
    ]);

  return {
    summary: {
      total,
      upcoming,
      completed,
      next: next ? playerRow(next) : undefined,
      lastPlayed: last ? playerRow(last) : undefined,
      ...totals,
    },
    items: latest.map(playerRow),
  };
}
