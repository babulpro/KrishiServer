import mongoose from "mongoose";
import AppError from "../../utils/AppError.js";
import { Crop } from "../crop/crop.model.js";
import { User } from "../user/user.model.js";
import { Batch } from "./batch.model.js";
import type {
  AdminListBatchesQuery,
  CreateBatchInput,
  ListBatchesQuery,
} from "./batch.validation.js";

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const createBatch = async (
  operatorEmail: string,
  payload: CreateBatchInput
) => {
  if (!mongoose.isValidObjectId(payload.cropId)) {
    throw new AppError(400, "Invalid crop id");
  }

  const [crop, operator] = await Promise.all([
    Crop.findById(payload.cropId),
    User.findOne({ email: operatorEmail }).select("name email farmName role isVerified"),
  ]);

  if (!crop) {
    throw new AppError(404, "Crop not found");
  }

  if (!crop.isActive) {
    throw new AppError(400, "Cannot create batch from an inactive crop");
  }

  if (!operator) {
    throw new AppError(404, "Operator not found");
  }

  return Batch.create({
    cropId: crop._id,
    cropName: crop.name,
    category: crop.category,
    title: payload.title,
    pricePerKg: payload.pricePerKg,
    minOrderKg: payload.minOrderKg,
    totalKg: payload.totalKg,
    availableKg: payload.totalKg,
    harvestDate: payload.harvestDate,
    deliveryWindow: payload.deliveryWindow,
    location: payload.location,
    operatorName: operator.name,
    operatorEmail: operator.email,
    farmName: operator.farmName,
    status: "open",
  });
};

export const listPublicBatches = async (query: ListBatchesQuery) => {
  const page = query.page ?? 1;
  const limit = query.limit ?? 9;
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = { status: "open" };

  if (query.category) {
    filter.category = query.category;
  }

  if (query.district) {
    filter["location.district"] = new RegExp(`^${escapeRegex(query.district)}$`, "i");
  }

  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [{ title: rx }, { cropName: rx }];
  }

  const sort: Record<string, 1 | -1> =
    query.sort === "price-asc"
      ? { pricePerKg: 1, createdAt: -1 }
      : query.sort === "price-desc"
        ? { pricePerKg: -1, createdAt: -1 }
        : query.sort === "harvest-soonest"
          ? { harvestDate: 1, createdAt: -1 }
          : { createdAt: -1 };

  const [batches, total] = await Promise.all([
    Batch.find(filter).sort(sort).skip(skip).limit(limit),
    Batch.countDocuments(filter),
  ]);

  return {
    batches,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
};

export const getBatchById = async (id: string) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, "Invalid batch id");
  }

  const batch = await Batch.findById(id);

  if (!batch) {
    throw new AppError(404, "Batch not found");
  }

  return batch;
};

export const listMyBatches = async (operatorEmail: string) => {
  return Batch.find({ operatorEmail }).sort({ createdAt: -1 });
};

export const listAdminBatches = async (query: AdminListBatchesQuery) => {
  const filter = query.status ? { status: query.status } : {};
  return Batch.find(filter).sort({ createdAt: -1 });
};
