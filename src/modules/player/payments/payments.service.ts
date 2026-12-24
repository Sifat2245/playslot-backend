import { env } from "../../../config/env.js";
import { getPrisma } from "../../../lib/prisma.js";
import { HttpError } from "../../../shared/httpError.js";
import { stripe } from "./stripe.js";

const summary = {
  id: true,
  venue: true,
  key: true,
  amount: true,
  duration: true,
  paymentIntentId: true,
  payment: true,
  status: true,
  turf: { select: { slug: true } },
} as const;

export async function checkout(playerId: string, id: string) {
  const db = getPrisma();
  const booking = await db.booking.findFirst({
    where: {
      id,
      playerId,
      status: "PENDING",
      payment: "UNPAID",
      expiresAt: { gt: new Date() },
      turf: { status: "ACTIVE", owner: { status: "ACTIVE", role: "OWNER" } },
    },
  });
  if (!booking?.expiresAt)
    throw new HttpError(409, "This hold is unavailable. Choose another slot.");

  const gateway = stripe();
  const sessions = gateway.checkout.sessions;
  const session = booking.checkoutId
    ? await sessions.retrieve(booking.checkoutId)
    : await sessions.create(
        {
          mode: "payment",
          allowed_payment_method_types: ["card"],
          client_reference_id: id,
          metadata: { bookingId: id },
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: "bdt",
                unit_amount: booking.amount * 100,
                product_data: {
                  name: booking.venue,
                  description: booking.key.replace("T", " ") + " Dhaka",
                },
              },
            },
          ],
          success_url: env.frontendUrl + "/payment/success?booking=" + id,
          cancel_url: env.frontendUrl + "/payment/cancel?booking=" + id,
          expires_at: Math.floor(booking.expiresAt.getTime() / 1000) + 32 * 60,
        },
        { idempotencyKey: "playslot-" + id },
      );

  if (session.status !== "open" || !session.url) {
    await reconcile(session.id);
    throw new HttpError(409, "This checkout has closed.");
  }

  const linked = await db.booking.updateMany({
    where: {
      id,
      playerId,
      checkoutId: booking.checkoutId,
      status: "PENDING",
      payment: "UNPAID",
      expiresAt: { gt: new Date() },
    },
    data: { checkoutId: session.id },
  });
  if (!linked.count) {
    const current = await db.booking.findUnique({
      where: { id },
      select: { checkoutId: true },
    });
    if (current?.checkoutId !== session.id) {
      await sessions.expire(session.id);
      throw new HttpError(409, "Your hold has ended.");
    }
  }
  return { url: session.url };
}

// Re-read Stripe on every callback. Conditional updates make duplicate events harmless.
export async function reconcile(checkoutId: string, release = false) {
  const db = getPrisma();
  const booking = await db.booking.findUnique({ where: { checkoutId } });
  if (!booking || booking.payment !== "UNPAID" || !booking.expiresAt) return;

  const sessions = stripe().checkout.sessions;
  const retrieve = () =>
    sessions.retrieve(checkoutId, { expand: ["payment_intent.latest_charge"] });
  let session = await retrieve();
  if (
    session.client_reference_id !== booking.id ||
    session.amount_total !== booking.amount * 100 ||
    session.currency !== "bdt"
  )
    throw new HttpError(409, "Checkout details do not match this booking.");

  const expired = booking.expiresAt.getTime() <= Date.now();
  if (session.status === "open" && (release || expired)) {
    try {
      session = await sessions.expire(checkoutId);
    } catch {
      session = await retrieve();
      if (session.status === "open")
        throw new HttpError(503, "Could not close the checkout. Try again.");
    }
  }

  const where = { checkoutId, status: "PENDING", payment: "UNPAID" } as const;
  if (session.status === "expired") {
    await db.booking.updateMany({
      where,
      data: {
        status: "CANCELLED",
        reason: release ? "Released by player" : "Payment hold expired",
        expiresAt: null,
        slotKey: null,
      },
    });
    return;
  }

  if (session.status !== "complete" || session.payment_status !== "paid")
    return;
  const intent = session.payment_intent;
  if (
    !intent ||
    typeof intent === "string" ||
    intent.status !== "succeeded" ||
    intent.amount_received !== booking.amount * 100 ||
    intent.currency !== "bdt"
  )
    throw new HttpError(409, "Payment has not been verified.");

  const charge = intent.latest_charge;
  if (!charge || typeof charge === "string")
    throw new HttpError(503, "Payment confirmation is pending.");
  const paidAt = new Date(charge.created * 1000);
  const late = paidAt >= booking.expiresAt;
  await db.booking.updateMany({
    where,
    data: {
      method: "Stripe",
      paymentIntentId: intent.id,
      paidAt,
      paidBy: booking.playerId,
      expiresAt: null,
      payment: late ? "REFUND_PENDING" : "PAID",
      ...(late
        ? {
            status: "CANCELLED",
            reason: "Payment after hold expired",
            slotKey: null,
          }
        : { status: "APPROVED" }),
    },
  });
}

export async function paymentStatus(playerId: string, id: string) {
  const db = getPrisma();
  const booking = await db.booking.findUnique({
    where: { id, playerId },
    select: { checkoutId: true },
  });
  if (!booking) throw new HttpError(404, "Booking not found.");
  if (booking.checkoutId) await reconcile(booking.checkoutId);
  return db.booking.findUnique({ where: { id, playerId }, select: summary });
}
