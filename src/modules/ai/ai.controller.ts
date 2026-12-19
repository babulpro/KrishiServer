import type { RequestHandler } from "express";
import AppError from "../../utils/AppError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import { askHarvestAssistant } from "./ai.service.js";
import { harvestAssistantSchema } from "./ai.validation.js";

export const harvestAssistant: RequestHandler = catchAsync(async (req, res) => {
  const email = req.user?.email;
  if (!email) {
    throw new AppError(401, "Unauthorized: login required");
  }

  const payload = harvestAssistantSchema.parse(req.body);
  const result = await askHarvestAssistant(email, payload);

  sendResponse(res, {
    message: "AI response generated successfully",
    data: result,
  });
});
