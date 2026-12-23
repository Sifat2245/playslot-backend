import type { CookieOptions } from "express";
import jwt from "jsonwebtoken";
import ms from "ms";
import { env } from "../../config/env.js";
import { HttpError } from "../../shared/httpError.js";

export const cookieName = "playslot_session";

export const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.production,
  sameSite: "lax",
  path: "/",
};

function signingKey() {
  if (!env.jwtSecret || env.jwtSecret.length < 32) {
    throw new HttpError(
      503,
      "JWT_SECRET must be configured with at least 32 characters.",
    );
  }

  return env.jwtSecret;
}

const issuer = "playslot-api";

export function issueSession(userId: string, sessionId: string) {
  const seconds = Math.floor(ms(env.jwtExpiresIn as ms.StringValue) / 1000);

  if (!Number.isSafeInteger(seconds) || seconds < 1) {
    throw new HttpError(503, "Invalid JWT_EXPIRES_IN.");
  }

  const token = jwt.sign({}, signingKey(), {
    algorithm: "HS256",
    issuer,
    subject: userId,
    jwtid: sessionId,
    expiresIn: seconds,
  });

  const maxAge = seconds * 1000;

  return { token, maxAge, expiresAt: new Date(Date.now() + maxAge) };
}

export function readSession(token: unknown) {
  if (typeof token !== "string" || !token) return null;

  const key = signingKey();

  try {
    const claims = jwt.verify(token, key, { algorithms: ["HS256"], issuer });

    if (typeof claims !== "string" && claims.jti && claims.sub && claims.exp) {
      return { id: claims.jti, userId: claims.sub };
    }
  } catch (error) {
    if (!(error instanceof jwt.JsonWebTokenError)) throw error;
  }

  return null;
}
