import { getPrisma } from "../../../lib/prisma.js";
import { HttpError } from "../../../shared/httpError.js";
import { pageInfo, text, option, label, size, type Query } from "../filters.js";
import { Prisma } from "../../../generated/prisma/client.js";
import type { Role } from "../../../generated/prisma/client.js";
import { userChanges, roles } from "./users.input.js";
const accountStates = { Active: "ACTIVE", Blocked: "BLOCKED" } as const;
export async function accountCounts() {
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
      provider: true,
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
        provider,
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
        provider: provider === "GOOGLE" ? "Google" : "Email",
        block:
          status === "BLOCKED"
            ? { reason: blockReason, notes: blockNotes }
            : undefined,
        stats: role === "OWNER" ? { "Total turfs": _count.turfs } : {},
      }),
    ),
  };
}

type Input = Record<string, unknown>;

export async function updateUser(current: string, id: string, body: Input) {
  if (current === id)
    throw new HttpError(403, "You cannot change your own access.");

  const data = userChanges(body);

  await getPrisma().$transaction(
    async (tx) => {
      const admin = await tx.user.findUnique({
        where: { id: current, status: "ACTIVE", role: "ADMIN" },
        select: { name: true },
      });

      if (!admin) throw new HttpError(403, "Admin access required.");

      const user = await tx.user.findUnique({
        where: { id, status: { not: "DELETED" } },
        select: {
          role: true,
          status: true,
          _count: { select: { turfs: { where: { status: "ACTIVE" } } } },
        },
      });

      if (!user) throw new HttpError(404, "User not found.");
      if (data.role === user.role || data.status === user.status)
        throw new HttpError(
          409,
          "This account already has the requested role or status.",
        );

      if (data.role && user.role === "OWNER" && user._count.turfs)
        throw new HttpError(
          409,
          "Resolve active turfs before changing this owner's role.",
        );

      if (
        data.role &&
        user.role === "OWNER" &&
        (await tx.booking.count({
          where: {
            turf: { ownerId: id },
            OR: [
              { status: { in: ["APPROVED", "PENDING"] } },
              { payment: "REFUND_PENDING" },
            ],
          },
        }))
      )
        throw new HttpError(
          409,
          "Resolve outstanding bookings or refunds before changing this role.",
        );

      const updated = await tx.user.update({
        where: { id },
        data,
        select: {
          role: true,
          status: true,
          blockReason: true,
          blockNotes: true,
        },
      });

      const roleChanged = updated.role !== user.role;
      const blocked = updated.status === "BLOCKED";

      await tx.userAccessLog.create({
        data: {
          userId: id,
          adminId: current,
          adminName: admin.name,
          action: roleChanged
            ? "ROLE_CHANGED"
            : blocked
              ? "BLOCKED"
              : "UNBLOCKED",
          previousRole: user.role,
          newRole: updated.role,
          reason: roleChanged ? null : updated.blockReason,
          notes: roleChanged ? null : updated.blockNotes,
        },
      });

      if (body.action !== "unblock") {
        await tx.session.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
