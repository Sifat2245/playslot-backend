import { history, paymentTotals, paymentReceipt } from "../history.js";
import { CatchAsync } from "../../../shared/catchAsync.js";
import { sendResponse } from "../../../shared/sendResponse.js";
import * as service from "./payments.service.js";
import { verifyEvent } from "./stripe.js";

export const checkout = CatchAsync(async (req, res) => {
  const data = await service.checkout(req.user!.id, String(req.params.id));
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Checkout ready.",
    data,
  });
});

export const status = CatchAsync(async (req, res) => {
  const data = await service.paymentStatus(req.user!.id, String(req.params.id));
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Payment checked.",
    data,
  });
});

export const webhook = CatchAsync(async (req, res) => {
  const event = verifyEvent(req.body, req.get("stripe-signature"));
  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.expired"
  ) {
    await service.reconcile(event.data.object.id);
  }
  res.sendStatus(200);
});

export const list = CatchAsync(async (req, res) => {
  const playerId = req.user!.id;
  const [rows, summary] = await Promise.all([
    history(playerId, req.query, true),
    paymentTotals(playerId),
  ]);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Payments loaded.",
    data: { ...rows, summary },
  });
});

export const receipt = CatchAsync(async (req, res) => {
  const data = await paymentReceipt(
    req.user!.id,
    String(req.params.transaction),
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Receipt loaded.",
    data,
  });
});
