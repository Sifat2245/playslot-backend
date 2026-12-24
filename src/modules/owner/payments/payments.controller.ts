import { CatchAsync } from "../../../shared/catchAsync.js";
import { sendResponse } from "../../../shared/sendResponse.js";
import { getPayments } from "./payments.service.js";

export const list = CatchAsync(async (req, res) => {
  const filters = new URLSearchParams(req.originalUrl.split("?")[1]);
  const data = await getPayments(req.user!.id, filters);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Records loaded.",
    data,
  });
});
