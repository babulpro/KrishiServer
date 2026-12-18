import { RequestHandler } from "express";
import { User } from "../modules/user/user.model.js";
import AppError from "../utils/AppError.js";
import catchAsync from "../utils/catchAsync.js";

export const verifyAdmin: RequestHandler = catchAsync(async (req, _res, next) => {
  if (!req.user?.email) {
    throw new AppError(401, "Unauthorized: login required");
  }

  const user = await User.findOne({ email: req.user.email }).select("role");

  if (!user) {
    throw new AppError(401, "Authenticated user not found");
  }

  if (user.role !== "admin") {
    throw new AppError(403, "Forbidden: admin role required");
  }

  req.user.role = user.role;
  next();
});
