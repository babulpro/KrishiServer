import { RequestHandler } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../../config/betterAuth.js";
import AppError from "../../utils/AppError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import { signAuthToken } from "./auth.service.js";

export const getAuthToken: RequestHandler = catchAsync(async (req, res) => {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });

  if (!session?.user?.email) {
    throw new AppError(401, "No active session. Please login first.");
  }

  const token = signAuthToken({
    id: String(session.user.id),
    email: session.user.email,
    role: (session.user as { role?: string }).role,
  });

  sendResponse(res, {
    message: "JWT generated successfully",
    data: { token },
  });
});

export const getMeTest: RequestHandler = (req, res) => {
  sendResponse(res, {
    message: "Token verified successfully",
    data: { user: req.user },
  });
};
