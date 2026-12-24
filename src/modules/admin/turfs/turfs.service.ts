import { getPrisma } from "../../../lib/prisma.js";
import { HttpError } from "../../../shared/httpError.js";
import { pageInfo, text, option, label, size, type Query } from "../filters.js";
import type { Prisma, TurfStatus } from "../../../generated/prisma/client.js";
import { turfChanges } from "./turfs.input.js";
const states = {
  Active: "ACTIVE",
  Inactive: "INACTIVE",
  Suspended: "SUSPENDED",
  Draft: "DRAFT",
} as const;
export async function getAllTurfs(query: Query, current: string) {
  const db = getPrisma();
  const contains = text(query.q);
  const search = { contains, mode: "insensitive" as const };
  const location = text(query.location);
  const where: Prisma.TurfWhereInput = {
    status: option(states, query.status),
    sport: text(query.sport) || undefined,
    AND: [
      contains ? { OR: [{ name: search }, { owner: { name: search } }] } : {},
      location ? { OR: [{ city: location }, { area: location }] } : {},
    ],
  };

  const [total, counts, options] = await Promise.all([
    db.turf.count({ where }),
    db.turf.groupBy({ by: ["status"], _count: true }),
    db.turf.groupBy({ by: ["sport", "area", "city"] }),
  ]);

  const pagination = pageInfo(total, query.page);
  const sort = query.sort;
  const order: Prisma.TurfOrderByWithRelationInput =
    sort === "Lowest price"
      ? { price: "asc" }
      : sort === "Highest price"
        ? { price: "desc" }
        : { createdAt: "desc" };

  const rows = await db.turf.findMany({
    where,
    orderBy: [order, { id: "asc" }],
    skip: (pagination.page - 1) * size,
    take: size,
    include: {
      _count: { select: { bookings: { where: { status: "APPROVED" } } } },
      owner: { select: { id: true, name: true, email: true, phone: true } },
    },
  });

  const count = (status: TurfStatus) =>
    counts.find((row) => row.status === status)?._count ?? 0;
  const unique = (values: string[]) => [...new Set(values)].sort();

  return {
    ...pagination,
    current,
    metrics: {
      "Total turfs": counts.reduce((sum, row) => sum + row._count, 0),
      "Active turfs": count("ACTIVE"),
      "Inactive turfs": count("INACTIVE"),
      "Suspended turfs": count("SUSPENDED"),
    },
    options: {
      sport: unique(options.map((t) => t.sport)),
      location: unique(options.flatMap((t) => [t.area, t.city])),
      status: Object.keys(states),
      sort: ["Newest first", "Lowest price", "Highest price"],
    },
    items: rows.map(({ photos, status, _count, ...t }) => ({
      confirmedBookings: _count.bookings,
      ...t,
      image: photos[0],
      status: label(states, status),
      active: status === "ACTIVE",
      review:
        status === "DRAFT"
          ? "activation"
          : t.deactivationRequested
            ? "deactivation"
            : undefined,
      suspended: status === "SUSPENDED",
    })),
  };
}

export async function updateTurf(
  id: string,
  { action }: Record<string, unknown>,
) {
  const { from, to: status } = turfChanges(action);

  const result = await getPrisma().turf.updateMany({
    where: {
      id,
      status: { in: [...from] },
      owner:
        status === "ACTIVE" ? { role: "OWNER", status: "ACTIVE" } : undefined,
    },
    data: { status, deactivationRequested: false },
  });

  if (!result.count)
    throw new HttpError(409, "Check the turf status and owner access.");
}
