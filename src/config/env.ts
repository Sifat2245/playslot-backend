import dotenv from "dotenv";

dotenv.config({ quiet: true });

const port = Number(process.env.PORT ?? 5000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

const production = process.env.NODE_ENV === "production";

const frontendUrl = production
  ? (process.env.PRODUCTION_FRONTEND_URL ?? "https://playslot.sifatbuilds.dev")
  : (process.env.LOCAL_FRONTEND_URL ?? "http://localhost:3000");

const backendUrl = production
  ? (process.env.PRODUCTION_BACKEND_URL ?? "https://ps.sifatbuilds.dev")
  : (process.env.LOCAL_BACKEND_URL ?? `http://localhost:${port}`);

export const env = {
  production,
  googleClientId: process.env.GOOGLE_CLIENT_ID?.trim(),
  stripeSecret: process.env.STRIPE_SECRET_KEY || process.env.STRIPEE_SECRET_KEY,
  stripeWebhook: process.env.STRIPE_WEBHOOK_SECRET,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "1h",
  port,
  databaseUrl: process.env.DATABASE_URL,
  frontendUrl: new URL(frontendUrl).origin,
  backendUrl: new URL(backendUrl).origin,
};
