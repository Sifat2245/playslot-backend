import { CatchAsync } from "../../../shared/catchAsync.js";
import { sendResponse } from "../../../shared/sendResponse.js";
import * as directory from "./directory.js";
import * as service from "./turfs.service.js";

export const getTurfs = CatchAsync(async (req, res) => {
  const { data, meta } = await service.getTurfs(req.query);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Turfs loaded.",
    meta,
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

export const getFilters = CatchAsync(async (_req, res) => {
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Filters loaded.",
    data: await directory.getFilters(),
  });
});

export const getAreas = CatchAsync(async (_req, res) => {
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Areas loaded.",
    data: await directory.getAreas(),
  });
});
