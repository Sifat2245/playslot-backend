import { analytics } from "./analytics.js";
import { activity } from "../../shared/bookings/activity.js";
import { localTime } from "../../owner/slots/time.js";
import { getPrisma } from "../../../lib/prisma.js";
import { accountCounts } from "../users/users.service.js";
import { roles } from "../users/users.input.js";
import { label } from "../filters.js";
export async function getOverview() {
  const db = getPrisma();
  const where = { status: { not: "DELETED" as const } };

  const [count, total, users, turfs, growth, records] = await Promise.all([
    accountCounts(),
    db.turf.count(),
    db.user.findMany({
      where,
      take: 5,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    }),
    db.turf.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, area: true, photos: true, price: true },
    }),
    db.$queryRaw<{ month: string; count: number }[]>`
      SELECT to_char(m, 'Mon') AS month, count(u.id)::int AS count
      FROM generate_series(date_trunc('month', now()) - interval '5 months',
        date_trunc('month', now()), interval '1 month') m
      LEFT JOIN "User" u ON u."createdAt" >= m AND u."createdAt" < m + interval '1 month'
        AND u.status <> 'DELETED'
      GROUP BY m ORDER BY m
    `,
    activity(),
  ]);

  const summary = analytics(records, localTime().slice(0, 10));
  return {
    ...summary,
    metrics: {
      "Total users": count(),
      "Total players": count("PLAYER"),
      "Total turf owners": count("OWNER"),
      "Total turfs": total,
      ...summary.metrics,
      "Blocked users": count("BLOCKED"),
    },
    charts: {
      ...summary.charts,
      growth: growth.map(({ month, count }) => [month, count]),
    },
    users: users.map(({ role, createdAt, ...user }) => ({
      ...user,
      role: label(roles, role),
      memberSince: createdAt.toISOString().slice(0, 10),
    })),
    turfs: turfs.map(({ photos, ...t }) => ({ ...t, image: photos[0] })),
  };
}
