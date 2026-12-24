import { verifyGoogle } from "./google.service.js";
import argon2 from "argon2";
import { Prisma } from "../../generated/prisma/client.js";
import { getPrisma } from "../../lib/prisma.js";
import { HttpError } from "../../shared/httpError.js";

async function verifyPassword(id: string, input: unknown) {
  if (!input || typeof input !== "object" || !("currentPassword" in input)) {
    throw new HttpError(400, "Enter your current password.");
  }

  const { currentPassword } = input;

  if (
    typeof currentPassword !== "string" ||
    !currentPassword ||
    currentPassword.length > 128
  ) {
    throw new HttpError(400, "Enter your current password.");
  }

  const user = await getPrisma().user.findUnique({
    where: { id, status: "ACTIVE" },
    select: { passwordHash: true, role: true },
  });

  if (
    !user?.passwordHash ||
    !(await argon2.verify(user.passwordHash, currentPassword))
  ) {
    throw new HttpError(403, "Incorrect current password.");
  }

  // Match the original hash again at write time in case another session changed it.
  return { id, status: "ACTIVE" as const, ...user };
}

export async function changePassword(id: string, input: unknown) {
  const where = await verifyPassword(id, input);
  const { currentPassword, newPassword, confirmPassword } = input as Record<
    string,
    unknown
  >;

  if (
    typeof newPassword !== "string" ||
    !newPassword.trim() ||
    newPassword.length < 8 ||
    newPassword.length > 128
  ) {
    throw new HttpError(400, "Use 8 to 128 characters for your new password.");
  }

  if (newPassword !== confirmPassword) {
    throw new HttpError(400, "Passwords do not match.");
  }

  if (newPassword === currentPassword) {
    throw new HttpError(400, "Choose a different password.");
  }

  const passwordHash = await argon2.hash(newPassword, {
    type: argon2.argon2id,
  });

  await getPrisma().$transaction(async (tx) => {
    const updated = await tx.user.updateMany({ where, data: { passwordHash } });

    if (!updated.count)
      throw new HttpError(409, "Account changed. Sign in again.");

    await tx.session.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  });
}

async function verifyGoogleOwner(id: string, credential: unknown) {
  const { googleId } = await verifyGoogle(credential);
  const user = await getPrisma().user.findUnique({
    where: { id, googleId, status: "ACTIVE" },
    select: { role: true },
  });
  if (!user) throw new HttpError(403, "Choose your own Google account.");
  return { id, googleId, status: "ACTIVE" as const, role: user.role };
}

export async function deleteAccount(id: string, input: unknown) {
  const body = input as Record<string, unknown> | undefined;
  if (body?.confirmDelete !== true) {
    throw new HttpError(400, "Confirm permanent account deletion.");
  }

  const where = body.credential
    ? await verifyGoogleOwner(id, body.credential)
    : await verifyPassword(id, input);

  await getPrisma().$transaction(
    async (tx) => {
      if (await tx.turf.count({ where: { ownerId: id } }))
        throw new HttpError(
          409,
          "Transfer or remove your turfs before deleting your account.",
        );

      if (where.role === "ADMIN") {
        const otherAdmin = await tx.user.findFirst({
          where: { id: { not: id }, role: "ADMIN", status: "ACTIVE" },
          select: { id: true },
        });

        if (!otherAdmin)
          throw new HttpError(409, "Keep at least one active admin.");
      }

      // Foreign keys cascade to this user's images and sessions.
      const deleted = await tx.user.deleteMany({ where });

      if (!deleted.count)
        throw new HttpError(409, "Account changed. Sign in again.");
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
