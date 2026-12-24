import { CatchAsync } from "../../../shared/catchAsync.js";
import { sendResponse } from "../../../shared/sendResponse.js";
import * as service from "./turfs.service.js";
import { updateId } from "../users/users.input.js";
export const getAllTurfs = CatchAsync(async (req, res) => {
  const data = await service.getAllTurfs(req.query, req.user!.id);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Report loaded.",
    data,
  });
});

export const updateTurf = CatchAsync(async (req, res) => {
  const id = updateId(req.params.id, req.body);

  await service.updateTurf(id, req.body);

  res.sendStatus(204);
});
