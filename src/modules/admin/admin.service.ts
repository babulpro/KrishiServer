import mongoose from "mongoose";
import { env } from "../../config/env.js";
import { getStripeClient } from "../../config/stripe.js";
import AppError from "../../utils/AppError.js";
import { Batch } from "../batch/batch.model.js";
import { Order } from "../order/order.model.js";
import { Payment } from "../payment/payment.model.js";
import { User } from "../user/user.model.js";
import type {
  UpdateUserRoleInput,
  VerifyOperatorInput,
} from "./admin.validation.js";

const safeUserFields =
  "name email image role phone district address farmName isVerified premiumPlan premiumStatus premiumCurrentPeriodEnd createdAt updatedAt";

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const emailPattern = (email: string): RegExp =>
  new RegExp(`^${escapeRegex(email.trim())}$`, "i");

const sameEmail = (a: string, b: string): boolean =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

const findUserOrThrow = async (userId: string) => {
  if (!mongoose.isValidObjectId(userId)) {
    throw new AppError(400, "Invalid user id");
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError(404, "User not found");
  }

  return user;
};

export const listUsers = async (role?: "user" | "operator" | "admin") => {
  const filter = role ? { role } : {};

  return User.find(filter).select(safeUserFields).sort({ createdAt: -1 });
};

export const setOperatorVerification = async (
  userId: string,
  payload: VerifyOperatorInput
) => {
  const user = await findUserOrThrow(userId);

  if (user.role !== "operator") {
    throw new AppError(400, "Only operator accounts can be verified");
  }

  user.isVerified = payload.isVerified;
  await user.save();

  return User.findById(user._id).select(safeUserFields);
};

export const updateUserRole = async (
  actorEmail: string,
  userId: string,
  payload: UpdateUserRoleInput
) => {
  const user = await findUserOrThrow(userId);

  if (sameEmail(user.email, actorEmail)) {
    throw new AppError(400, "You cannot change your own role");
  }

  if (user.role === payload.role) {
    return User.findById(user._id).select(safeUserFields);
  }

  user.role = payload.role;
  // Role changes reset operator verification so the admin verifies new operators.
  // This also clears the flag when an operator becomes a buyer or admin.
  user.isVerified = false;
  await user.save();

  return User.findById(user._id).select(safeUserFields);
};

export const deleteUserCascade = async (
  actorEmail: string,
  userId: string
) => {
  const user = await findUserOrThrow(userId);

  if (sameEmail(user.email, actorEmail)) {
    throw new AppError(400, "You cannot delete your own account");
  }

  const emailRx = emailPattern(user.email);

  const batches = await Batch.find({ operatorEmail: emailRx }).select("_id");
  const batchIds = batches.map((batch) => batch._id);

  const orderFilterOr: Record<string, unknown>[] = [
    { buyerEmail: emailRx },
    { operatorEmail: emailRx },
  ];
  if (batchIds.length > 0) {
    orderFilterOr.push({ batchId: { $in: batchIds } });
  }

  const orders = await Order.find({ $or: orderFilterOr }).select("_id");
  const orderIds = orders.map((order) => order._id);

  const paymentFilterOr: Record<string, unknown>[] = [
    { buyerEmail: emailRx },
    { operatorEmail: emailRx },
  ];
  if (orderIds.length > 0) {
    paymentFilterOr.push({ orderId: { $in: orderIds } });
  }

  // Delete child records first so a failure never leaves orphaned activity.
  const [paymentsResult, ordersResult, batchesResult] = await Promise.all([
    Payment.deleteMany({
      $or: paymentFilterOr,
      type: { $ne: "subscription" },
    }),
    Order.deleteMany({ $or: orderFilterOr }),
    batchIds.length > 0
      ? Batch.deleteMany({ _id: { $in: batchIds } })
      : Promise.resolve({ deletedCount: 0 }),
  ]);

  // Stop any active Premium billing so a deleted operator is not charged again.
  if (env.STRIPE_SECRET_KEY && user.stripeSubscriptionId) {
    try {
      await getStripeClient().subscriptions.cancel(user.stripeSubscriptionId);
    } catch {
      // Subscription may already be canceled in Stripe; deletion should still proceed.
    }
  }

  // Revoke BetterAuth login sessions and linked accounts (Google/credential).
  let deletedSessions = 0;
  let deletedAccounts = 0;
  const db = mongoose.connection.db;
  if (db) {
    const userIdMatch = { $in: [user._id, String(user._id)] };
    const [sessionResult, accountResult] = await Promise.all([
      db.collection("session").deleteMany({ userId: userIdMatch }),
      db.collection("account").deleteMany({ userId: userIdMatch }),
    ]);
    deletedSessions = sessionResult.deletedCount ?? 0;
    deletedAccounts = accountResult.deletedCount ?? 0;
  }

  await User.deleteOne({ _id: user._id });

  return {
    user: {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
    },
    deleted: {
      batches: batchesResult.deletedCount ?? 0,
      orders: ordersResult.deletedCount ?? 0,
      payments: paymentsResult.deletedCount ?? 0,
      sessions: deletedSessions,
      accounts: deletedAccounts,
    },
  };
};
