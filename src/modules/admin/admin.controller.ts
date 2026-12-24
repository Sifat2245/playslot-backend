import { CatchAsync } from "../../shared/catchAsync.js";
import { sendResponse } from "../../shared/sendResponse.js";
import { updateId } from "./admin.input.js";
import * as service from "./admin.service.js";

export const getOverview = CatchAsync(async (_req, res) => {
  const data = await service.getOverview();

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Report loaded.",
    data,
  });
});

export const getAllUsers = CatchAsync(async (req, res) => {
  const data = await service.getAllUsers(req.query, req.user!.id);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Report loaded.",
    data,
  });
});

export const getAllTurfs = CatchAsync(async (req, res) => {
  const data = await service.getAllTurfs(req.query, req.user!.id);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Report loaded.",
    data,
  });
});

export const updateUser = CatchAsync(async (req, res) => {
  const id = updateId(req.params.id, req.body);

  await service.updateUser(req.user!.id, id, req.body);

  res.sendStatus(204);
});

export const updateTurf = CatchAsync(async (req, res) => {
  const id = updateId(req.params.id, req.body);

  await service.updateTurf(id, req.body);

  res.sendStatus(204);
});
