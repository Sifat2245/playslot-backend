import { json, Router } from "express";
import { rateLimit } from "express-rate-limit";
import { verifyToken } from "../../middleware/verifyToken.js";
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
authRoutes.get("/me", verifyToken, controller.me);
authRoutes.patch(
  "/me",
  verifyToken,
  json({ limit: "3mb" }),
  controller.updateProfile,
);
authRoutes.get("/me/images/:id", verifyToken, controller.profileImage);
authRoutes.post("/logout", controller.logout);

authRoutes.patch(
  "/change-password",
  verifyToken,
  limit,
  json(),
  controller.changePassword,
);
authRoutes.delete("/me", verifyToken, limit, json(), controller.deleteAccount);
