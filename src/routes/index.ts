import { overview } from "../modules/player/overview/overview.controller.js";
import { raw } from "express";
import { playerPayments } from "../modules/player/payments/payments.routes.js";
import { webhook } from "../modules/player/payments/payments.controller.js";
import { expireHolds } from "../middleware/expireHolds.js";
import { playerBookings } from "../modules/player/bookings/bookings.routes.js";
import { publicTurfs } from "../modules/public/turfs/turfs.routes.js";
import { adminRoutes } from "../modules/admin/admin.routes.js";
import { Router } from "express";
import { env } from "../config/env.js";
import { Role } from "../generated/prisma/enums.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { authRoutes } from "../modules/auth/auth.routes.js";
import { ownerRoutes } from "../modules/owner/owner.routes.js";
import { turfImage } from "../modules/owner/turfs/turfs.controller.js";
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

apiRouter.post("/payments/webhook", raw({ type: "application/json" }), webhook);
apiRouter.get(
  "/player/overview",
  requireAuth(Role.PLAYER),
  expireHolds,
  overview,
);
apiRouter.use("/player/payments", requireAuth(Role.PLAYER), playerPayments);
apiRouter.use("/auth", authRoutes);
apiRouter.use("/turfs", publicTurfs);

// Mount each dashboard router after its role guard.
apiRouter.use(
  "/player/bookings",
  requireAuth(Role.PLAYER),
  expireHolds,
  playerBookings,
);
apiRouter.use("/owner", requireAuth(Role.OWNER), expireHolds, ownerRoutes);
apiRouter.use("/admin", requireAuth(Role.ADMIN), expireHolds, adminRoutes);
apiRouter.get(
  "/turf-images/:id.webp",
  requireAuth(Role.OWNER, Role.ADMIN),
  turfImage,
);
