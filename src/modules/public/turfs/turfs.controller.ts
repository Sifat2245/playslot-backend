import { CatchAsync } from "../../../shared/catchAsync.js";
import { sendResponse } from "../../../shared/sendResponse.js";
import * as service from "./turfs.service.js";

export const getTurfs = CatchAsync(async (_req, res) => {
  const data = await service.getTurfs();
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Turfs loaded.",
    data,
  });
});

export const getTurf = CatchAsync(async (req, res) => {
  const data = await service.getTurf(String(req.params.slug));
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Turf loaded.",
    data,
  });
});

export const getImage = CatchAsync(async (req, res) => {
  res.type("image/webp").send(await service.getImage(String(req.params.id)));
});
