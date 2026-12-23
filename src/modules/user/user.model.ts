import mongoose from "mongoose";

export type UserRole = "user" | "operator" | "admin";

export type SubscriptionPlan = "monthly" | "yearly";

export type SubscriptionStatus =
  | "active"
  | "trialing"
  | "past_due"
  | "canceled"
  | "incomplete"
  | "incomplete_expired"
  | "unpaid"
  | "paused";

export interface IUser {
  name: string;
  email: string;
  emailVerified?: boolean;
  image?: string;

  role: UserRole;
  phone?: string;
  district?: string;
  address?: string;
  farmName?: string;
  isVerified: boolean;

  premiumPlan?: SubscriptionPlan;
  premiumStatus?: SubscriptionStatus;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  premiumCurrentPeriodEnd?: Date;

  createdAt?: Date;
  updatedAt?: Date;
}

const userSchema = new mongoose.Schema<IUser>(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    emailVerified: { type: Boolean, default: false },
    image: { type: String },

    role: {
      type: String,
      enum: ["user", "operator", "admin"],
      default: "user",
    },
    phone: { type: String },
    district: { type: String },
    address: { type: String },
    farmName: { type: String },
    isVerified: { type: Boolean, default: false },

    premiumPlan: {
      type: String,
      enum: ["monthly", "yearly"],
    },
    premiumStatus: {
      type: String,
      enum: [
        "active",
        "trialing",
        "past_due",
        "canceled",
        "incomplete",
        "incomplete_expired",
        "unpaid",
        "paused",
      ],
    },
    stripeCustomerId: { type: String },
    stripeSubscriptionId: { type: String },
    premiumCurrentPeriodEnd: { type: Date },
  },
  {
    timestamps: true,
    collection: "user",
  }
);

export const User =
  (mongoose.models.User as mongoose.Model<IUser>) ||
  mongoose.model<IUser>("User", userSchema);
