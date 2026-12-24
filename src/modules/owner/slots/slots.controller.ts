import { CatchAsync } from "../../../shared/catchAsync.js";
import { sendResponse } from "../../../shared/sendResponse.js";
import * as service from "./slots.service.js";

export const getSlots = CatchAsync(async (req, res) => {
  const data = await service.getSlots(
    req.user!.id,
    String(req.params.id),
    req.query.date,
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Slots loaded.",
    data,
  });
});

export const generateSlots = CatchAsync(async (req, res) => {
  const message = await service.generateSlots(
    req.user!.id,
    String(req.params.id),
    req.body ?? {},
  );
  sendResponse(res, { statusCode: 200, success: true, message });
});

export const blockSlots = CatchAsync(async (req, res) => {
  const message = await service.blockSlots(
    req.user!.id,
    String(req.params.id),
    req.body ?? {},
  );
  sendResponse(res, { statusCode: 200, success: true, message });
});

export const createSlot = CatchAsync(async (req, res) => {
  const message = await service.changeSlot(
    req.user!.id,
    String(req.params.id),
    "create",
    req.body ?? {},
  );
  sendResponse(res, { statusCode: 201, success: true, message });
});

export const editSlot = CatchAsync(async (req, res) => {
  const message = await service.changeSlot(
    req.user!.id,
    String(req.params.id),
    "edit",
    req.body ?? {},
  );
  sendResponse(res, { statusCode: 200, success: true, message });
});

export const deleteSlot = CatchAsync(async (req, res) => {
  const message = await service.changeSlot(
    req.user!.id,
    String(req.params.id),
    "remove",
    req.body ?? {},
  );
  sendResponse(res, { statusCode: 200, success: true, message });
});

export const unblockSlot = CatchAsync(async (req, res) => {
  const message = await service.changeSlot(
    req.user!.id,
    String(req.params.id),
    "unblock",
    req.body ?? {},
  );
  sendResponse(res, { statusCode: 200, success: true, message });
});
