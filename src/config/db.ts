import mongoose from "mongoose";
import { env } from "./env.js";
import AppError from "../utils/AppError.js";

let dbConnection: Promise<typeof mongoose> | null = null;

export const connectDB = async (): Promise<void> => {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (!env.MONGODB_URI) {
    throw new AppError(500, "MONGODB_URI is missing in environment variables");
  }

  if (!dbConnection) {
    mongoose.connection.on("error", (error) => {
      console.error("MongoDB connection error:", error);
    });

    dbConnection = mongoose.connect(env.MONGODB_URI).then((conn) => {
      console.log("MongoDB connected successfully");
      return conn;
    });
  }

  await dbConnection;
};
