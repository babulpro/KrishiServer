import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_URL: z.string().default("http://localhost:3000"),

  MONGODB_URI: z.string().optional(),

  BETTER_AUTH_SECRET: z.string().optional(),
  BETTER_AUTH_URL: z.string().optional(),

  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  JWT_SECRET: z.string().optional(),
  JWT_EXPIRES_IN: z.string().default("7d"),

  SSLCOMMERZ_STORE_ID: z.string().optional(),
  SSLCOMMERZ_STORE_PASSWORD: z.string().optional(),
  SSLCOMMERZ_IS_LIVE: z.enum(["true", "false"]).default("false"),
  SSLCOMMERZ_SUCCESS_URL: z.string().optional(),
  SSLCOMMERZ_FAIL_URL: z.string().optional(),
  SSLCOMMERZ_CANCEL_URL: z.string().optional(),

  GEMINI_API_KEY: z.string().optional(),
});

export const env = envSchema.parse(process.env);
