import type { RequestHandler } from "express";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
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

export const getAdminStatsHandler: RequestHandler = catchAsync(
  async (_req, res) => {
    const stats = await getAdminStats();
    sendResponse(res, {
      message: "Admin stats retrieved successfully",
      data: stats,
    });
  },
);
