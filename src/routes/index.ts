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
import { verifyToken } from "../middleware/verifyToken.js";
import { authorize } from "../middleware/authorize.js";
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
apiRouter.use("/auth", authRoutes);
apiRouter.use("/turfs", publicTurfs);

apiRouter.use("/player", verifyToken, authorize(Role.PLAYER));
apiRouter.get("/player/overview", expireHolds, overview);
apiRouter.use("/player/payments", playerPayments);
apiRouter.use("/player/bookings", expireHolds, playerBookings);

apiRouter.use(
  "/owner",
  verifyToken,
  authorize(Role.OWNER),
  expireHolds,
  ownerRoutes,
);
apiRouter.use(
  "/admin",
  verifyToken,
  expireHolds,
  adminRoutes,
);

apiRouter.get(
  "/turf-images/:id.webp",
  verifyToken,
  authorize(Role.OWNER, Role.ADMIN),
  turfImage,
);
