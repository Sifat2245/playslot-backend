import Stripe from "stripe";
import { env } from "../../../config/env.js";
import { HttpError } from "../../../shared/httpError.js";

let client: Stripe | undefined;

export function stripe() {
  if (!env.stripeSecret)
    throw new HttpError(503, "Stripe Checkout is unavailable.");
  return (client ??= new Stripe(env.stripeSecret, {
    timeout: 7000,
    maxNetworkRetries: 1,
  }));
}

export function verifyEvent(body: Buffer, signature?: string) {
  if (!env.stripeWebhook)
    throw new HttpError(503, "Stripe webhook is not configured.");
  if (!signature) throw new HttpError(400, "Missing signature.");

  const gateway = stripe();
  try {
    return gateway.webhooks.constructEvent(body, signature, env.stripeWebhook);
  } catch {
    throw new HttpError(400, "Invalid signature.");
  }
}
