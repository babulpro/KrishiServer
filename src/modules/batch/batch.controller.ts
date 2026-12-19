import type { RequestHandler } from "express";
import AppError from "../../utils/AppError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import {
  createBatch,
  deleteMyBatch,
  getBatchById,
  getMyBatchOrders,
  listAdminBatches,
  listMyBatches,
  listPublicBatches,
  updateMyBatch,
  updateMyBatchStatus,
} from "./batch.service.js";
import {
  adminListBatchesQuerySchema,
  createBatchSchema,
  listBatchesQuerySchema,
  updateBatchSchema,
  updateBatchStatusSchema,
} from "./batch.validation.js";

export const createBatchHandler: RequestHandler = catchAsync(async (req, res) => {
  const email = req.user?.email;
  if (!email) {
    throw new AppError(401, "Unauthorized: login required");
  }

  const payload = createBatchSchema.parse(req.body);
  const batch = await createBatch(email, payload);

  sendResponse(res, {
    statusCode: 201,
    message: "Batch created successfully",
    data: { batch },
  });
});

export const getBatches: RequestHandler = catchAsync(async (req, res) => {
  const query = listBatchesQuerySchema.parse(req.query);
  const result = await listPublicBatches(query);

  sendResponse(res, {
    message: "Batches retrieved successfully",
    data: result,
  });
});

export const getBatch: RequestHandler = catchAsync(async (req, res) => {
  const batch = await getBatchById(String(req.params.id));

  sendResponse(res, {
    message: "Batch retrieved successfully",
    data: { batch },
  });
});

export const getMyBatches: RequestHandler = catchAsync(async (req, res) => {
  const email = req.user?.email;
  if (!email) {
    throw new AppError(401, "Unauthorized: login required");
  }

  const batches = await listMyBatches(email);

  sendResponse(res, {
    message: "Operator batches retrieved successfully",
    data: { batches },
  });
});

export const getAdminBatches: RequestHandler = catchAsync(async (req, res) => {
  const query = adminListBatchesQuerySchema.parse(req.query);
  const batches = await listAdminBatches(query);

  sendResponse(res, {
    message: "Batches retrieved successfully",
    data: { batches },
  });
});

export const updateBatchHandler: RequestHandler = catchAsync(async (req, res) => {
  const email = req.user?.email;
  if (!email) {
    throw new AppError(401, "Unauthorized: login required");
  }

  const payload = updateBatchSchema.parse(req.body);
  const batch = await updateMyBatch(String(req.params.id), email, payload);

  sendResponse(res, {
    message: "Batch updated successfully",
    data: { batch },
  });
});

export const deleteBatchHandler: RequestHandler = catchAsync(async (req, res) => {
  const email = req.user?.email;
  if (!email) {
    throw new AppError(401, "Unauthorized: login required");
  }

  const batch = await deleteMyBatch(String(req.params.id), email);

  sendResponse(res, {
    message: "Batch deleted successfully",
    data: { batch },
  });
});

export const updateBatchStatusHandler: RequestHandler = catchAsync(async (req, res) => {
  const email = req.user?.email;
  if (!email) {
    throw new AppError(401, "Unauthorized: login required");
  }

  const payload = updateBatchStatusSchema.parse(req.body);
  const batch = await updateMyBatchStatus(String(req.params.id), email, payload);

  sendResponse(res, {
    message: "Batch status updated successfully",
    data: { batch },
  });
});

export const getBatchOrdersHandler: RequestHandler = catchAsync(async (req, res) => {
  const email = req.user?.email;
  if (!email) {
    throw new AppError(401, "Unauthorized: login required");
  }

  const result = await getMyBatchOrders(String(req.params.id), email);

  sendResponse(res, {
    message: "Batch orders retrieved successfully",
    data: result,
  });
});
