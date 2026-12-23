import cors from "cors";
import express, { Application, Request, Response } from "express";
import { env } from "./config/env.js";
import { globalErrorHandler } from "./middlewares/globalErrorHandler.js";
import { notFound } from "./middlewares/notFound.js";
import adminRoutes from "./modules/admin/admin.route.js";
import aiRoutes from "./modules/ai/ai.route.js";
import authRoutes from "./modules/auth/auth.route.js";
import batchRoutes from "./modules/batch/batch.route.js";
import cropRoutes from "./modules/crop/crop.route.js";
import orderRoutes from "./modules/order/order.route.js";
import { paymentRoutes, paymentWebhookRoutes } from "./modules/payment/payment.route.js";
import { adminStatsRoutes, operatorStatsRoutes } from "./modules/stats/stats.route.js";
import subscriptionRoutes from "./modules/subscription/subscription.route.js";
import userRoutes from "./modules/user/user.route.js";
import AppError from "./utils/AppError.js";

const app: Application = express();

const allowedOrigins = env.CLIENT_URL.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new AppError(403, `Origin ${origin} is not allowed by CORS`));
    },
    credentials: true,
  })
);

// Auth routes stay before express.json() because BetterAuth reads the raw request stream.
app.use(authRoutes);

// Stripe webhook needs the raw request body for signature verification.
app.use("/api/payments", paymentWebhookRoutes);

app.use(express.json());

app.use("/api/users", userRoutes);
app.use("/api/admin", adminStatsRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/operator", operatorStatsRoutes);
app.use("/api/crops", cropRoutes);
app.use("/api/batches", batchRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use("/api/ai", aiRoutes);

app.get("/api/health", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "KrishiHaat server is running",
  });
});

app.use(notFound);
app.use(globalErrorHandler);

export default app;
