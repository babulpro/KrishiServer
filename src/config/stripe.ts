import Stripe from "stripe";
import { env } from "./env.js";
import AppError from "../utils/AppError.js";

let stripeClient: Stripe | null = null;

export const getStripeClient = (): Stripe => {
  if (!env.STRIPE_SECRET_KEY) {
    throw new AppError(500, "STRIPE_SECRET_KEY is missing in environment variables");
  }

  if (!stripeClient) {
    stripeClient = new Stripe(env.STRIPE_SECRET_KEY);
  }

  return stripeClient;
};
