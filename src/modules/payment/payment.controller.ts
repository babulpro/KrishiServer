import type { RequestHandler } from "express";
import AppError from "../../utils/AppError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import { listAdminPayments, listMyPayments } from "./payment.service.js";
import { listPaymentsQuerySchema } from "./payment.validation.js";

export const getMyPayments: RequestHandler = catchAsync(async (req, res) => {
  const email = req.user?.email;
  if (!email) {
    throw new AppError(401, "Unauthorized: login required");
  }

  const query = listPaymentsQuerySchema.parse(req.query);
  const payments = await listMyPayments(email, query);

  sendResponse(res, {
    message: "Payments retrieved successfully",
    data: { payments },
  });
});

export const getAdminPayments: RequestHandler = catchAsync(async (req, res) => {
  const query = listPaymentsQuerySchema.parse(req.query);
  const result = await listAdminPayments(query);

  sendResponse(res, {
    message: "Payments retrieved successfully",
    data: result,
  });
});
