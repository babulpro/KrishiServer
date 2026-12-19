import type { RequestHandler } from "express";
import { handleStripeWebhook } from "./payment.service.js";

export const stripeWebhookHandler: RequestHandler = async (req, res) => {
  const signature = req.headers["stripe-signature"];

  if (typeof signature !== "string") {
    res.status(400).json({ success: false, message: "Missing Stripe signature" });
    return;
  }

  try {
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(JSON.stringify(req.body ?? {}));

    const result = await handleStripeWebhook(rawBody, signature);
    res.status(200).json({ received: true, ...result });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Webhook processing failed";
    res.status(400).json({ success: false, message });
  }
};
