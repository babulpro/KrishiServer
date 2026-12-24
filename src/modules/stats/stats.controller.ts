import type { RequestHandler } from "express";
import AppError from "../../utils/AppError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import { listOperatorOrders } from "../order/order.service.js";
import { listOperatorOrdersQuerySchema } from "../order/order.validation.js";
import { getAdminStats, getOperatorStats } from "./stats.service.js";

export const getOperatorStatsHandler: RequestHandler = catchAsync(
  async (req, res) => {
    const stats = await getOperatorStats(req.user!.email);
    sendResponse(res, {
      message: "Operator stats retrieved successfully",
      data: stats,
    });
  },
);

export const getOperatorOrdersHandler: RequestHandler = catchAsync(
  async (req, res) => {
    const email = req.user?.email;
    if (!email) {
      throw new AppError(401, "Unauthorized: login required");
    }
    const query = listOperatorOrdersQuerySchema.parse(req.query);
    const result = await listOperatorOrders(email, query);

    sendResponse(res, {
      message: "Operator orders retrieved successfully",
      data: result,
    });
  },
);

export const getAdminStatsHandler: RequestHandler = catchAsync(
  async (_req, res) => {
    const stats = await getAdminStats();
    sendResponse(res, {
      message: "Admin stats retrieved successfully",
      data: stats,
    });
  },
);
