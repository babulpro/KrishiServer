import type { RequestHandler } from "express";
import { handleStripeWebhook } from "./payment.service.js";
import AppError from "../../utils/AppError.js";

export const stripeWebhookHandler: RequestHandler = async (req, res) => {
  const signature = req.headers["stripe-signature"];

  if (typeof signature !== "string") {
    res.status(400).json({ success: false, message: "Missing Stripe signature" });
    return;
  }

  if (!Buffer.isBuffer(req.body)) {
    res.status(400).json({
      success: false,
      message: "Stripe webhook requires raw body buffer",
    });
    return;
  }

  try {
    const result = await handleStripeWebhook(req.body, signature);
    res.status(200).json({ received: true, ...result });
  } catch (error) {
    const statusCode = error instanceof AppError ? error.statusCode : 400;
    const message =
      error instanceof Error ? error.message : "Webhook processing failed";
    res.status(statusCode).json({ success: false, message });
  }
};
