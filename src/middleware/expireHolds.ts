import { getPrisma } from "../lib/prisma.js";
import { CatchAsync } from "../shared/catchAsync.js";
import { reconcile } from "../modules/player/payments/payments.service.js";

// Cleanup is request-driven so it also works without a persistent server.
export const expireHolds = CatchAsync(async (_req, _res, next) => {
  const db = getPrisma();
  const due = {
    expiresAt: { lte: new Date() },
    status: "PENDING",
    payment: "UNPAID",
  } as const;
  await db.booking.updateMany({
    where: { ...due, checkoutId: null },
    data: {
      status: "CANCELLED",
      reason: "Payment hold expired",
      slotKey: null,
      expiresAt: null,
    },
  });

  // Keep slots locked if Stripe cannot confirm a checkout's state.
  const pending = await db.booking.findMany({
    where: { ...due, checkoutId: { not: null } },
    select: { checkoutId: true },
    orderBy: { updatedAt: "asc" },
    take: 5,
  });
  await Promise.allSettled(pending.map((row) => reconcile(row.checkoutId!)));

  next();
});
