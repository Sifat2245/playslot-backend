import { Prisma } from "../../generated/prisma/client.js";
import { getPrisma } from "../../lib/prisma.js";
import { HttpError } from "../../shared/httpError.js";
import { userChanges, turfChanges } from "./admin.input.js";

export { getAllUsers, getAllTurfs, getOverview } from "./admin.queries.js";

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

export async function updateTurf(id: string, { action }: Input) {
  const { from, to: status } = turfChanges(action);

  const result = await getPrisma().turf.updateMany({
    where: {
      id,
      status: { in: [...from] },
      owner:
        status === "ACTIVE" ? { role: "OWNER", status: "ACTIVE" } : undefined,
    },
    data: { status },
  });

  if (!result.count)
    throw new HttpError(409, "Check the turf status and owner access.");
}
