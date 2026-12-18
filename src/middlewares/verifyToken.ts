import { RequestHandler } from "express";
import AppError from "../utils/AppError.js";
import catchAsync from "../utils/catchAsync.js";
import { verifyAuthToken } from "../modules/auth/auth.service.js";

export const verifyToken: RequestHandler = catchAsync(async (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AppError(401, "Unauthorized: Bearer token is required");
  }

  const token = authHeader.slice(7).trim();

  if (!token) {
    throw new AppError(401, "Unauthorized: token is missing");
  }

  const payload = verifyAuthToken(token);

  req.user = {
    id: payload.id,
    email: payload.email,
    role: payload.role,
  };

  next();
});
