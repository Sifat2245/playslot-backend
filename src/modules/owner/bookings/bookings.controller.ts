import { CatchAsync } from "../../../shared/catchAsync.js";
import { sendResponse } from "../../../shared/sendResponse.js";
import * as service from "./bookings.service.js";

export const getBookings = CatchAsync(async (req, res) => {
  const data = await service.getBookings(req.user!.id, req.query);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Bookings loaded.",
    data,
  });
});

export const bookForPlayer = CatchAsync(async (req, res) => {
  const data = await service.bookForPlayer(req.user!.id, req.body ?? {});
  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: `Booking #${data.id} confirmed for ${data.player.name}.`,
    data,
  });
});

export const updateBooking = CatchAsync(async (req, res) => {
  await service.updateBooking(
    req.user!.id,
    String(req.params.id),
    req.body ?? {},
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Booking updated.",
  });
});
