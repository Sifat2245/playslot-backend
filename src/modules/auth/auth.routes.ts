import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { env } from "../../config/env.js";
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

authRoutes.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  const origin = req.get("origin");

  if (
    req.method === "POST" &&
    origin &&
    origin !== env.frontendUrl &&
    origin !== env.backendUrl
  ) {
    throw new HttpError(403, "Origin not allowed.");
  }

  next();
});

authRoutes.post("/register", limit, controller.register);
authRoutes.post("/login", limit, controller.login);
authRoutes.get("/me", controller.me);
authRoutes.post("/logout", controller.logout);
