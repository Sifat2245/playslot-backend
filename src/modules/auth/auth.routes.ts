import { json, Router } from "express";
import { rateLimit } from "express-rate-limit";
import { requireAuth } from "../../middleware/requireAuth.js";
import { HttpError } from "../../shared/httpError.js";
import * as controller from "./auth.controller.js";

export const authRoutes = Router();

const limit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, _res, next) =>
    next(new HttpError(429, "Too many attempts. Try again later.")),
});

authRoutes.post("/register", limit, json(), controller.register);
authRoutes.post("/google", limit, json({ limit: "12kb" }), controller.google);
authRoutes.post("/login", limit, json(), controller.login);
authRoutes.get("/me", requireAuth(), controller.me);
authRoutes.patch(
  "/me",
  requireAuth(),
  json({ limit: "3mb" }),
  controller.updateProfile,
);
authRoutes.get("/me/images/:id", requireAuth(), controller.profileImage);
authRoutes.post("/logout", controller.logout);

authRoutes.patch(
  "/change-password",
  requireAuth(),
  limit,
  json(),
  controller.changePassword,
);
authRoutes.delete(
  "/me",
  requireAuth(),
  limit,
  json(),
  controller.deleteAccount,
);
