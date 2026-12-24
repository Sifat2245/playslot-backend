import { CatchAsync } from "../../../shared/catchAsync.js";
import { sendResponse } from "../../../shared/sendResponse.js";
import { getOverview } from "./overview.service.js";

export const overview = CatchAsync(async (req, res) => {
  const data = await getOverview(req.user!.id);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Overview loaded.",
    data,
  });
});
