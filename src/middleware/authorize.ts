import type { RequestHandler } from "express";
import type { Role } from "../generated/prisma/enums.js";
import { HttpError } from "../shared/httpError.js";

export function authorize(...allowedRoles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      throw new HttpError(401, "Sign in required.");
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw new HttpError(
        403,
        "You do not have permission to access this resource.",
      );
    }

    next();
  };
}
