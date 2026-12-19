import type { RequestHandler } from "express";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import {
  createCrop,
  deleteCrop,
  listCrops,
  updateCrop,
} from "./crop.service.js";
import {
  createCropSchema,
  listCropsQuerySchema,
  updateCropSchema,
} from "./crop.validation.js";

export const getCrops: RequestHandler = catchAsync(async (req, res) => {
  const query = listCropsQuerySchema.parse(req.query);
  const crops = await listCrops(query);

  sendResponse(res, {
    message: "Crops retrieved successfully",
    data: { crops },
  });
});

export const createCropHandler: RequestHandler = catchAsync(async (req, res) => {
  const payload = createCropSchema.parse(req.body);
  const crop = await createCrop(payload);

  sendResponse(res, {
    statusCode: 201,
    message: "Crop created successfully",
    data: { crop },
  });
});

export const updateCropHandler: RequestHandler = catchAsync(async (req, res) => {
  const payload = updateCropSchema.parse(req.body);
  const crop = await updateCrop(String(req.params.id), payload);

  sendResponse(res, {
    message: "Crop updated successfully",
    data: { crop },
  });
});

export const deleteCropHandler: RequestHandler = catchAsync(async (req, res) => {
  const crop = await deleteCrop(String(req.params.id));

  sendResponse(res, {
    message: "Crop deactivated successfully",
    data: { crop },
  });
});
