import { OAuth2Client } from "google-auth-library";
import { env } from "../../config/env.js";
import { getPrisma } from "../../lib/prisma.js";
import { HttpError } from "../../shared/httpError.js";
import { createAccount, startSession } from "./auth.service.js";

const google = new OAuth2Client();

export async function verifyGoogle(credential: unknown) {
  if (typeof credential !== "string" || !credential || credential.length > 8192)
    throw new HttpError(400, "Choose a Google account to continue.");

  if (!env.googleClientId)
    throw new HttpError(503, "Google sign-in is not configured.");

  const ticket = await google
    .verifyIdToken({
      idToken: credential,
      audience: env.googleClientId,
    })
    .catch(() => {
      throw new HttpError(
        401,
        "Could not verify Google sign-in. Please try again.",
      );
    });

  const claims = ticket.getPayload();
  if (!claims?.sub || !claims.email || claims.email_verified !== true)
    throw new HttpError(401, "Use a Google account with a verified email.");

  const email = claims.email.trim().toLowerCase();
  const name = (claims.name?.trim() || email.split("@")[0]!).slice(0, 100);
  return { googleId: claims.sub, email, name };
}

export async function googleLogin(body: unknown) {
  const input = body as Record<string, unknown> | undefined;
  const role = input?.role;
  if (role !== undefined && role !== "player" && role !== "owner")
    throw new HttpError(400, "Choose Player or Turf Owner.");

  const identity = await verifyGoogle(input?.credential);
  const account = await getPrisma().user.findUnique({
    where: { googleId: identity.googleId },
    select: { id: true, status: true },
  });

  if (account) return startSession(account, { googleId: identity.googleId });

  if (role === undefined) {
    const existing = await getPrisma().user.findUnique({
      where: { email: identity.email },
      select: { id: true },
    });
    if (existing)
      throw new HttpError(
        409,
        "Email already registered. Use your original sign-in method.",
      );

    return { requiresRole: true as const, email: identity.email };
  }

  // The credential is verified again before creating the account.
  return createAccount({
    ...identity,
    role: role === "owner" ? "OWNER" : "PLAYER",
    provider: "GOOGLE",
  });
}
