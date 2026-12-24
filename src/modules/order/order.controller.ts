import type { RequestHandler } from "express";
import AppError from "../../utils/AppError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import {
  createOrderAndInitiatePayment,
  listMyOrders,
  resumeOrderPayment,
} from "./order.service.js";
import {
  createOrderSchema,
  listMyOrdersQuerySchema,
} from "./order.validation.js";

export const createOrder: RequestHandler = catchAsync(async (req, res) => {
  const email = req.user?.email;
  if (!email) {
    throw new AppError(401, "Unauthorized: login required");
  }

  const payload = createOrderSchema.parse(req.body);
  const result = await createOrderAndInitiatePayment(email, payload);

  sendResponse(res, {
    statusCode: 201,
    message: "Order created and Stripe checkout initiated",
    data: result,
  });
});

export const payOrder: RequestHandler = catchAsync(async (req, res) => {
  const email = req.user?.email;
  if (!email) {
    throw new AppError(401, "Unauthorized: login required");
  }

  const result = await resumeOrderPayment(email, String(req.params.id ?? ""));

  sendResponse(res, {
    message: "Secure payment started",
    data: result,
  });
});

export const getMyOrders: RequestHandler = catchAsync(async (req, res) => {
  const email = req.user?.email;
  if (!email) {
    throw new AppError(401, "Unauthorized: login required");
  }

  const query = listMyOrdersQuerySchema.parse(req.query);
  const orders = await listMyOrders(email, query);

  sendResponse(res, {
    message: "Orders retrieved successfully",
    data: { orders },
  });
});
