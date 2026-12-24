import { CatchAsync } from "../../../shared/catchAsync.js";
import { sendResponse } from "../../../shared/sendResponse.js";
import * as service from "./overview.service.js";
export const getOverview = CatchAsync(async (req, res) => {
  const data = await service.getOverview(req.user!.id);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Overview loaded.",
    data,
  });
});

export const getActivity = CatchAsync(async (req, res) => {
  const data = await service.getActivity(req.user!.id);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Activity loaded.",
    data,
  });
});
