import { RequestHandler } from "express";
import { User } from "../modules/user/user.model.js";
import AppError from "../utils/AppError.js";
import catchAsync from "../utils/catchAsync.js";

const checkOperator = (requireVerified: boolean): RequestHandler => {
  return catchAsync(async (req, _res, next) => {
    if (!req.user?.email) {
      throw new AppError(401, "Unauthorized: login required");
    }

    const user = await User.findOne({ email: req.user.email }).select(
      "role isVerified"
    );

    if (!user) {
      throw new AppError(401, "Authenticated user not found");
    }

    if (user.role !== "operator") {
      throw new AppError(403, "Forbidden: operator role required");
    }

    if (requireVerified && !user.isVerified) {
      throw new AppError(
        403,
        "Forbidden: operator account is not verified by admin"
      );
    }

    req.user.role = user.role;
    next();
  });
};

export const verifyOperator = checkOperator(false);
export const verifyVerifiedOperator = checkOperator(true);
