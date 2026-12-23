import type { RequestHandler } from "express";
import { CatchAsync } from "../../shared/catchAsync.js";
import { sendResponse } from "../../shared/sendResponse.js";
import * as auth from "./auth.service.js";
import { cookieName, cookieOptions } from "./auth.token.js";

export const register = CatchAsync(async (req, res) => {
  const user = await auth.register(req.body);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Account created.",
    data: user,
  });
});

export const login = CatchAsync(async (req, res) => {
  const { user, token, maxAge } = await auth.login(req.body);

  res.cookie(cookieName, token, { ...cookieOptions, maxAge });

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Signed in.",
    data: user,
  });
});

export const me: RequestHandler = (req, res) => {
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Current user.",
    data: req.user,
  });
};

export const logout = CatchAsync(async (req, res) => {
  await auth.logout(req.cookies[cookieName]);

  res.clearCookie(cookieName, cookieOptions);

  sendResponse(res, { statusCode: 200, success: true, message: "Signed out." });
});

export const updateProfile = CatchAsync(async (req, res) => {
  const user = await auth.updateProfile(req.user!, req.body);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Profile updated.",
    data: user,
  });
});

export const profileImage = CatchAsync(async (req, res) => {
  const image = await auth.getImage(req.user!.id, String(req.params.id));

  res.type("image/webp").send(image);
});
