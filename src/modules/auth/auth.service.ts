import jwt, { SignOptions } from "jsonwebtoken";
import { env } from "../../config/env.js";
import AppError from "../../utils/AppError.js";

export interface AuthTokenUser {
  id: string;
  email: string;
  role?: string;
}

export interface AuthTokenPayload {
  id: string;
  email: string;
  role?: string;
}

const getJwtSecret = (): string => {
  if (!env.JWT_SECRET) {
    throw new AppError(500, "JWT_SECRET is missing in environment variables");
  }

  return env.JWT_SECRET;
};

export const signAuthToken = (user: AuthTokenUser): string => {
  const payload = {
    id: user.id,
    email: user.email,
    ...(user.role ? { role: user.role } : {}),
  };

  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: (env.JWT_EXPIRES_IN || "7d") as SignOptions["expiresIn"],
  });
};

export const verifyAuthToken = (token: string): AuthTokenPayload => {
  try {
    const decoded = jwt.verify(token, getJwtSecret());

    if (typeof decoded === "string" || typeof decoded.email !== "string") {
      throw new AppError(401, "Invalid or expired token");
    }

    return {
      id: String(decoded.id ?? decoded.sub ?? ""),
      email: decoded.email,
      role: typeof decoded.role === "string" ? decoded.role : undefined,
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError(401, "Invalid or expired token");
  }
};
