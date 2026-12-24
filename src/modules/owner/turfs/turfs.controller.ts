import { CatchAsync } from "../../../shared/catchAsync.js";
import { sendResponse } from "../../../shared/sendResponse.js";
import * as service from "./turfs.service.js";
import { getImage } from "./turfs.images.js";

export const getTurf = CatchAsync(async (req, res) => {
  const turf = await service.ownedTurf(req.user!.id, String(req.params.id));
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Turf loaded.",
    data: service.listing(turf),
  });
});
export const getMyTurfs = CatchAsync(async (req, res) => {
  const data = await service.getMyTurfs(req.user!.id);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Turfs loaded.",
    data,
  });
});

export const createTurf = CatchAsync(async (req, res) => {
  const data = await service.createTurf(req.user!.id, req.body);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Turf submitted for admin approval.",
    data,
  });
});

export const editTurf = CatchAsync(async (req, res) => {
  const data = await service.editTurf(
    req.user!.id,
    String(req.params.id),
    req.body,
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Changes saved.",
    data,
  });
});

export const requestDeactivation = CatchAsync(async (req, res) => {
  await service.requestDeactivation(req.user!.id, String(req.params.id));

  res.sendStatus(204);
});

export const deleteTurf = CatchAsync(async (req, res) => {
  await service.deleteTurf(req.user!.id, String(req.params.id));

  res.sendStatus(204);
});

export const turfImage = CatchAsync(async (req, res) => {
  const image = await getImage(
    String(req.params.id),
    req.user!.id,
    req.user!.role === "ADMIN",
  );

  res.type("image/webp").send(image);
});
