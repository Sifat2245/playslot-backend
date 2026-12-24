import { CatchAsync } from "../../../shared/catchAsync.js";
import { sendResponse } from "../../../shared/sendResponse.js";
import * as service from "./users.service.js";
import { updateId } from "./users.input.js";
export const getAllUsers = CatchAsync(async (req, res) => {
  const data = await service.getAllUsers(req.query, req.user!.id);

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
