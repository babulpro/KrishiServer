import { model, models, Schema } from "mongoose";

export type UserRole = "user" | "operator" | "admin";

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

  createdAt?: Date;
  updatedAt?: Date;
}

const userSchema = new Schema<IUser>(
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
  },
  {
    timestamps: true,
    collection: "user",
  }
);

export const User = models.User || model<IUser>("User", userSchema);
