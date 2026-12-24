import { CatchAsync } from "../../../shared/catchAsync.js";
import { sendResponse } from "../../../shared/sendResponse.js";
import * as service from "./overview.service.js";
export const getOverview = CatchAsync(async (_req, res) => {
  const data = await service.getOverview();

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Report loaded.",
    data,
  });
});
