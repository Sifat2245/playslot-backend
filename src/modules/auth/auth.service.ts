import { randomUUID } from "node:crypto";
import argon2 from "argon2";
import { Prisma } from "../../generated/prisma/client.js";
import { getPrisma } from "../../lib/prisma.js";
import { HttpError } from "../../shared/httpError.js";
import { credentials, registration } from "./auth.input.js";
import { profileChanges } from "./profile.input.js";
import { issueSession, readSession } from "./auth.token.js";

const profile = {
  id: true,
  name: true,
  email: true,
  provider: true,
  phone: true,
  address: true,
  sports: true,
  business: true,
  businessPhone: true,
  businessAddress: true,
  images: { select: { id: true, kind: true } },
  role: true,
  status: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export async function register(input: unknown) {
  const { password, ...user } = registration(input);
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });

  return createAccount({ ...user, passwordHash });
}

export async function createAccount(user: Prisma.UserCreateInput) {
  const userId = randomUUID();
  const id = randomUUID();
  const { token, maxAge, expiresAt } = issueSession(userId, id);

  try {
    const account = await getPrisma().user.create({
      data: {
        ...user,
        id: userId,
        sessions: { create: { id, expiresAt } },
      },
      select: profile,
    });
    return { user: account, token, maxAge };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new HttpError(
        409,
        "Email already registered. Use your original sign-in method.",
      );
    }

    throw error;
  }
}

export async function login(input: unknown) {
  const { email, password } = credentials(input);

  const account = await getPrisma().user.findUnique({
    where: { email },
    select: { id: true, status: true, passwordHash: true },
  });

  if (
    !account?.passwordHash ||
    !(await argon2.verify(account.passwordHash, password))
  ) {
    throw new HttpError(401, "Incorrect email or password.");
  }

  return startSession(account, { passwordHash: account.passwordHash });
}

export async function startSession(
  account: { id: string; status: string },
  identity: { passwordHash: string } | { googleId: string },
) {
  if (account.status === "BLOCKED")
    throw new HttpError(403, "Your account is blocked.");

  if (account.status !== "ACTIVE")
    throw new HttpError(403, "Account unavailable.");

  const id = randomUUID();
  const { token, maxAge, expiresAt } = issueSession(account.id, id);

  const user = await getPrisma().$transaction(async (tx) => {
    // Serialize session creation with password changes and account deletion.
    const credential =
      "passwordHash" in identity
        ? Prisma.sql`"passwordHash" = ${identity.passwordHash}`
        : Prisma.sql`"googleId" = ${identity.googleId}`;
    const [current] = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "User"
      WHERE id = ${account.id}::uuid AND ${credential}
        AND status = 'ACTIVE'
      FOR UPDATE
    `;

    if (!current) throw new HttpError(401, "Account changed. Sign in again.");

    const session = await tx.session.create({
      data: { id, userId: account.id, expiresAt },
      select: { user: { select: profile } },
    });

    return session.user;
  });

  return { user, token, maxAge };
}

export async function currentUser(token: unknown) {
  const claims = readSession(token);

  if (!claims) throw new HttpError(401, "Sign in required.");

  const session = await getPrisma().session.findFirst({
    where: { ...claims, revokedAt: null, expiresAt: { gt: new Date() } },
    select: { user: { select: profile } },
  });

  if (!session) throw new HttpError(401, "Session expired.");

  if (session.user.status !== "ACTIVE")
    throw new HttpError(403, "Account unavailable.");

  return session.user;
}

export async function logout(token: unknown) {
  const claims = readSession(token);

  if (!claims) return;

  await getPrisma().session.updateMany({
    where: { ...claims, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

type CurrentUser = Awaited<ReturnType<typeof currentUser>>;

export async function updateProfile(user: CurrentUser, input: unknown) {
  const data = await profileChanges(input, user.role);

  return getPrisma().user.update({
    where: { id: user.id, role: user.role, status: "ACTIVE" },
    data,
    select: profile,
  });
}

export async function getImage(userId: string, imageId: string) {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      imageId,
    )
  ) {
    throw new HttpError(404, "Image not found.");
  }

  const image = await getPrisma().profileImage.findFirst({
    where: { id: imageId, userId },
    select: { data: true },
  });

  if (!image) throw new HttpError(404, "Image not found.");

  return Buffer.from(image.data);
}
