import AppError from "../../utils/AppError.js";
import { User } from "./user.model.js";
import type { UpdateProfileInput } from "./user.validation.js";

const safeUserFields =
  "name email image role phone district address farmName isVerified premiumPlan premiumStatus premiumCurrentPeriodEnd createdAt updatedAt";

export const getMyProfile = async (email: string) => {
  const user = await User.findOne({ email }).select(safeUserFields);

  if (!user) {
    throw new AppError(404, "User not found");
  }

  return user;
};

export const updateMyProfile = async (
  email: string,
  payload: UpdateProfileInput
) => {
  const user = await User.findOneAndUpdate(
    { email },
    { $set: payload },
    { new: true, runValidators: true }
  ).select(safeUserFields);

  if (!user) {
    throw new AppError(404, "User not found");
  }

  return user;
};
