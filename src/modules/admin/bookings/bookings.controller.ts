import { CatchAsync } from "../../../shared/catchAsync.js";
import { sendResponse } from "../../../shared/sendResponse.js";
import { getBookings } from "./bookings.service.js";

export const list = CatchAsync(async (req, res) => {
  const filters = new URLSearchParams(req.originalUrl.split("?")[1]);
  const data = await getBookings(filters);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Records loaded.",
    data,
  });
});
