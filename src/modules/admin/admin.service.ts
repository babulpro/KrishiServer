import mongoose from "mongoose";
import AppError from "../../utils/AppError.js";
import { User } from "../user/user.model.js";
import type { VerifyOperatorInput } from "./admin.validation.js";

const safeUserFields =
  "name email image role phone district address farmName isVerified createdAt updatedAt";

export const listUsers = async (role?: "user" | "operator" | "admin") => {
  const filter = role ? { role } : {};

  return User.find(filter).select(safeUserFields).sort({ createdAt: -1 });
};

export const setOperatorVerification = async (
  userId: string,
  payload: VerifyOperatorInput
) => {
  if (!mongoose.isValidObjectId(userId)) {
    throw new AppError(400, "Invalid user id");
  }

  const user = await User.findById(userId).select(safeUserFields);

  if (!user) {
    throw new AppError(404, "User not found");
  }

  if (user.role !== "operator") {
    throw new AppError(400, "Only operator accounts can be verified");
  }

  user.isVerified = payload.isVerified;
  await user.save();

  return user;
};
