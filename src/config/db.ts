import mongoose from "mongoose";
import { env } from "./env.js";
import AppError from "../utils/AppError.js";

export const connectDB = async (): Promise<void> => {
  if (!env.MONGODB_URI) {
    throw new AppError(500, "MONGODB_URI is missing in environment variables");
  }

  mongoose.connection.on("error", (error) => {
    console.error("MongoDB connection error:", error);
  });

  await mongoose.connect(env.MONGODB_URI);

  console.log("MongoDB connected successfully");
};
