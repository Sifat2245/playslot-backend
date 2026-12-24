import { history } from "../history.js";
import { CatchAsync } from "../../../shared/catchAsync.js";
import { sendResponse } from "../../../shared/sendResponse.js";
import * as service from "./bookings.service.js";

export const activeHold = CatchAsync(async (req, res) => {
  const data = await service.activeHold(req.user!.id, req.query.turfId);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Current hold loaded.",
    data,
  });
});

export const createBooking = CatchAsync(async (req, res) => {
  const data = await service.createBooking(req.user!.id, req.body ?? {});

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Slot held for payment.",
    data,
  });
});

export const releaseHold = CatchAsync(async (req, res) => {
  await service.releaseHold(req.user!.id, String(req.params.id));

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Slot released.",
  });
});

export const list = CatchAsync(async (req, res) => {
  const data = await history(req.user!.id, req.query, false);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Bookings loaded.",
    data,
  });
});
