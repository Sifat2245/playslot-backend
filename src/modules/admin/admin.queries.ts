import { roles } from "./admin.input.js";
import type {
  Prisma,
  Role,
  TurfStatus,
} from "../../generated/prisma/client.js";
import { getPrisma } from "../../lib/prisma.js";

const states = {
  Active: "ACTIVE",
  Inactive: "INACTIVE",
  Suspended: "SUSPENDED",
  Draft: "DRAFT",
} as const;
const accountStates = { Active: "ACTIVE", Blocked: "BLOCKED" } as const;
const size = 8;

type Query = Record<string, unknown>;

function pageInfo(total: number, value: unknown) {
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(value)) || 1));

  return { total, page, pages };
}

function label(options: Record<string, string>, value: Role | TurfStatus) {
  return Object.keys(options).find((key) => options[key] === value);
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function option<T extends string>(options: Record<string, T>, key: unknown) {
  return Object.hasOwn(options, text(key)) ? options[text(key)] : undefined;
}

async function accountCounts() {
  const counts = await getPrisma().user.groupBy({
    by: ["role", "status"],
    where: { status: { not: "DELETED" } },
    _count: true,
  });

  return (key?: Role | "ACTIVE" | "BLOCKED") =>
    counts.reduce(
      (sum, row) =>
        sum + (!key || row.status === key || row.role === key ? row._count : 0),
      0,
    );
}

export async function getAllUsers(query: Query, current: string) {
  const db = getPrisma();
  const contains = text(query.q);
  const search = { contains, mode: "insensitive" as const };
  const where: Prisma.UserWhereInput = {
    status: option(accountStates, query.status) ?? { not: "DELETED" },
    role: option(roles, query.role),
    OR: contains
      ? [{ name: search }, { email: search }, { phone: search }]
      : undefined,
  };

  const [total, count] = await Promise.all([
    db.user.count({ where }),
    accountCounts(),
  ]);

  const pagination = pageInfo(total, query.page);
  const rows = await db.user.findMany({
    where,
    orderBy: [
      { createdAt: query.sort === "Oldest first" ? "asc" : "desc" },
      { id: "asc" },
    ],
    skip: (pagination.page - 1) * size,
    take: size,
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      address: true,
      role: true,
      status: true,
      createdAt: true,
      blockReason: true,
      blockNotes: true,
      accessHistory: {
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          adminName: true,
          action: true,
          previousRole: true,
          newRole: true,
          reason: true,
          notes: true,
          createdAt: true,
        },
      },
      _count: { select: { turfs: true } },
    },
  });

  return {
    ...pagination,
    current,
    metrics: {
      "Total users": count(),
      "Active users": count("ACTIVE"),
      "Blocked users": count("BLOCKED"),
      "Turf owners": count("OWNER"),
    },
    options: {
      role: Object.keys(roles),
      status: Object.keys(accountStates),
      sort: ["Newest first", "Oldest first"],
    },
    items: rows.map(
      ({
        createdAt,
        role,
        status,
        blockReason,
        blockNotes,
        accessHistory,
        _count,
        ...user
      }) => ({
        ...user,
        role: label(roles, role),
        accessHistory: accessHistory.map((entry) => ({
          ...entry,
          previousRole: label(roles, entry.previousRole),
          newRole: label(roles, entry.newRole),
        })),
        memberSince: createdAt.toISOString().slice(0, 10),
        provider: "Email",
        block:
          status === "BLOCKED"
            ? { reason: blockReason, notes: blockNotes }
            : undefined,
        stats: role === "OWNER" ? { "Total turfs": _count.turfs } : {},
      }),
    ),
  };
}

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
    items: rows.map(({ photos, status, ...t }) => ({
      ...t,
      image: photos[0],
      status: label(states, status),
      active: status === "ACTIVE",
      suspended: status === "SUSPENDED",
    })),
  };
}

export async function getOverview() {
  const db = getPrisma();
  const where = { status: { not: "DELETED" as const } };

  const [count, total, users, turfs, growth] = await Promise.all([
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
  ]);

  return {
    metrics: {
      "Total users": count(),
      "Total players": count("PLAYER"),
      "Total turf owners": count("OWNER"),
      "Total turfs": total,
      "Blocked users": count("BLOCKED"),
    },
    growth: growth.map(({ month, count }) => [month, count]),
    users: users.map(({ role, createdAt, ...user }) => ({
      ...user,
      role: label(roles, role),
      memberSince: createdAt.toISOString().slice(0, 10),
    })),
    turfs: turfs.map(({ photos, ...t }) => ({ ...t, image: photos[0] })),
  };
}
