import type { Response } from "express";
import { CatchAsync } from "../../../shared/catchAsync.js";
import { sendResponse } from "../../../shared/sendResponse.js";
import type { report } from "../bookings/report.js";
import { exportPayments } from "./csv.js";
import { receiptBooking } from "./downloads.service.js";
import { receipt } from "./receipt.js";

export const downloadReceipt = CatchAsync(async (req, res) => {
  const booking = await receiptBooking(
    req.user!,
    String(req.params.transaction),
  );
  const pdf = await receipt(booking);

  res.attachment("PlaySlot-" + booking.transaction + ".pdf").send(pdf);
});

export function sendReport(
  res: Response,
  data: ReturnType<typeof report>,
  filters: URLSearchParams,
) {
  if (filters.get("export") === "csv") {
    res.attachment("playslot-payments.csv").send(exportPayments(data.items));
    return;
  }

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Records loaded.",
    data,
  });
}
