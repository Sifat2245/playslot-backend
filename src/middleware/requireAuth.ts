import type { Role } from "../generated/prisma/enums.js";
import { currentUser } from "../modules/auth/auth.service.js";
import { cookieName } from "../modules/auth/auth.token.js";
import { CatchAsync } from "../shared/catchAsync.js";
import { HttpError } from "../shared/httpError.js";

declare module "express-serve-static-core" {
  interface Request {
    user?: Awaited<ReturnType<typeof currentUser>>;
  }
}

// Without a role list, any active signed-in account can access the route.
export function requireAuth(...allowedRoles: Role[]) {
  return CatchAsync(async (req, _res, next) => {
    const user = await currentUser(req.cookies[cookieName]);

    if (allowedRoles.length && !allowedRoles.includes(user.role)) {
      throw new HttpError(
        403,
        "You do not have permission to access this resource.",
      );
    }

    req.user = user;
    next();
  });
}
