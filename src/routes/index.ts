import { adminRoutes } from "../modules/admin/admin.routes.js";
import { Router } from "express";
import { env } from "../config/env.js";
import { Role } from "../generated/prisma/enums.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { authRoutes } from "../modules/auth/auth.routes.js";
import { HttpError } from "../shared/httpError.js";

export const apiRouter = Router();

apiRouter.use((req, res, next) => {
  res.set("Cache-Control", "private, no-store");

  const origin = req.get("origin");

  if (
    !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
    origin &&
    origin !== env.frontendUrl &&
    origin !== env.backendUrl
  ) {
    throw new HttpError(403, "Origin not allowed.");
  }

  next();
});

apiRouter.use("/auth", authRoutes);

// Mount each dashboard router after its role guard.
apiRouter.use("/player", requireAuth(Role.PLAYER));
apiRouter.use("/owner", requireAuth(Role.OWNER));
apiRouter.use("/admin", requireAuth(Role.ADMIN), adminRoutes);
