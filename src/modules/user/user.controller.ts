import { RequestHandler } from "express";
import AppError from "../../utils/AppError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import { getMyProfile, updateMyProfile } from "./user.service.js";
import { updateProfileSchema } from "./user.validation.js";

export const getMe: RequestHandler = catchAsync(async (req, res) => {
  const email = req.user?.email;

  if (!email) {
    throw new AppError(401, "Unauthorized: login required");
  }

  const user = await getMyProfile(email);

  sendResponse(res, {
    message: "Profile retrieved successfully",
    data: { user },
  });
});

export const updateMe: RequestHandler = catchAsync(async (req, res) => {
  const email = req.user?.email;

  if (!email) {
    throw new AppError(401, "Unauthorized: login required");
  }

  const payload = updateProfileSchema.parse(req.body);
  const user = await updateMyProfile(email, payload);

  sendResponse(res, {
    message: "Profile updated successfully",
    data: { user },
  });
});
