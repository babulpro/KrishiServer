import type { RequestHandler } from "express";
import AppError from "../../utils/AppError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import {
  createSubscriptionCheckout,
  getSubscriptionStatus,
} from "./subscription.service.js";
import { createSubscriptionCheckoutSchema } from "./subscription.validation.js";

export const getSubscriptionStatusHandler: RequestHandler = catchAsync(
  async (req, res) => {
    const email = req.user?.email;
    if (!email) {
      throw new AppError(401, "Unauthorized: login required");
    }

    const status = await getSubscriptionStatus(email);

    sendResponse(res, {
      message: "Subscription status retrieved successfully",
      data: status,
    });
  }
);

export const createSubscriptionCheckoutHandler: RequestHandler = catchAsync(
  async (req, res) => {
    const email = req.user?.email;
    if (!email) {
      throw new AppError(401, "Unauthorized: login required");
    }

    const payload = createSubscriptionCheckoutSchema.parse(req.body);
    const checkout = await createSubscriptionCheckout(email, payload);

    sendResponse(res, {
      statusCode: 201,
      message: "Premium checkout session created",
      data: checkout,
    });
  }
);
