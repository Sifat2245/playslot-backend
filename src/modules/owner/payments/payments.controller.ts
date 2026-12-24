import { CatchAsync } from "../../../shared/catchAsync.js";
import { sendReport } from "../../shared/payments/downloads.controller.js";
import { getPayments } from "./payments.service.js";

export const list = CatchAsync(async (req, res) => {
  const filters = new URLSearchParams(req.originalUrl.split("?")[1]);
  const data = await getPayments(req.user!.id, filters);

  sendReport(res, data, filters);
});
