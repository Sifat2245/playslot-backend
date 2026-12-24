import { currentUser } from "../modules/auth/auth.service.js";
import { cookieName } from "../modules/auth/auth.token.js";
import { CatchAsync } from "../shared/catchAsync.js";

declare module "express-serve-static-core" {
  interface Request {
    user?: Awaited<ReturnType<typeof currentUser>>;
  }
}

export const verifyToken = CatchAsync(async (req, _res, next) => {
  req.user = await currentUser(req.cookies[cookieName]);

  next();
});
