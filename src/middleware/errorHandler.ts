import type { ErrorRequestHandler } from "express";
import { HttpError } from "../shared/httpError.js";
import { sendResponse } from "../shared/sendResponse.js";

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);

  const problem =
    error instanceof HttpError
      ? error
      : error?.type === "entity.parse.failed"
        ? new HttpError(400, "Invalid JSON.")
        : error?.type === "entity.too.large"
          ? new HttpError(413, "Request too large.")
          : new HttpError(500, "Internal server error.");

  if (problem.status === 500)
    console.error("Request failed", error?.name, error?.code);

  sendResponse(res, {
    statusCode: problem.status,
    success: false,
    message: problem.message,
  });
};
