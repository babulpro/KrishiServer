import express, { Router } from "express";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { verifyUser } from "../../middlewares/verifyUser.js";
import { getMyPayments } from "./payment.controller.js";
import { stripeWebhookHandler } from "./payment.webhook.js";

// Mounted BEFORE express.json() so Stripe signature verification can use the raw body.
export const paymentWebhookRoutes = Router();
paymentWebhookRoutes.post(
  "/webhook",
  express.raw({ type: "application/json" }),
  stripeWebhookHandler
);

// Mounted AFTER express.json().
export const paymentRoutes = Router();
paymentRoutes.get("/my", verifyToken, verifyUser, getMyPayments);
