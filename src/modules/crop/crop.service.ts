import mongoose from "mongoose";
import AppError from "../../utils/AppError.js";
import { Crop } from "./crop.model.js";
import type {
  CreateCropInput,
  ListCropsQuery,
  UpdateCropInput,
} from "./crop.validation.js";

const isDuplicateKeyError = (error: unknown): boolean => {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
};

export const listCrops = async (query: ListCropsQuery) => {
  const filter: Record<string, unknown> = {
    isActive: query.isActive ? query.isActive === "true" : true,
  };

  if (query.category) {
    filter.category = query.category;
  }

  return Crop.find(filter).sort({ createdAt: -1 });
};

export const createCrop = async (payload: CreateCropInput) => {
  try {
    return await Crop.create(payload);
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(409, "Crop already exists");
    }
    throw error;
  }
};

export const updateCrop = async (id: string, payload: UpdateCropInput) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, "Invalid crop id");
  }

  try {
    const crop = await Crop.findByIdAndUpdate(
      id,
      { $set: payload },
      { new: true, runValidators: true }
    );

    if (!crop) {
      throw new AppError(404, "Crop not found");
    }

    return crop;
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(409, "Crop already exists");
    }
    throw error;
  }
};

export const deleteCrop = async (id: string) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, "Invalid crop id");
  }

  const crop = await Crop.findByIdAndUpdate(
    id,
    { $set: { isActive: false } },
    { new: true }
  );

  if (!crop) {
    throw new AppError(404, "Crop not found");
  }

  return crop;
};
