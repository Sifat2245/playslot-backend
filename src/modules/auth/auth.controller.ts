import { googleLogin } from "./google.service.js";
import type { RequestHandler } from "express";
import { CatchAsync } from "../../shared/catchAsync.js";
import { sendResponse } from "../../shared/sendResponse.js";
import * as account from "./account.service.js";
import * as auth from "./auth.service.js";
import { cookieName, cookieOptions } from "./auth.token.js";

export const register = CatchAsync(async (req, res) => {
  const { user, token, maxAge } = await auth.register(req.body);

  res.cookie(cookieName, token, { ...cookieOptions, maxAge });

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Account created.",
    data: user,
  });
});

function signIn(authenticate: typeof auth.login | typeof googleLogin) {
  return CatchAsync(async (req, res) => {
    const result = await authenticate(req.body);

    if ("requiresRole" in result) {
      sendResponse(res, {
        statusCode: 200,
        success: true,
        message: "Choose your account type.",
        data: result,
      });
      return;
    }

    const { user, token, maxAge } = result;

    res.cookie(cookieName, token, { ...cookieOptions, maxAge });

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Signed in.",
      data: user,
    });
  });
}

export const login = signIn(auth.login);
export const google = signIn(googleLogin);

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

export const changePassword = CatchAsync(async (req, res) => {
  await account.changePassword(req.user!.id, req.body);

  res.clearCookie(cookieName, cookieOptions);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Password changed. Sign in again.",
  });
});

export const deleteAccount = CatchAsync(async (req, res) => {
  await account.deleteAccount(req.user!.id, req.body);

  res.clearCookie(cookieName, cookieOptions);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Account deleted.",
  });
});
