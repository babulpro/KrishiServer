import mongoose from "mongoose";
import { CROP_CATEGORIES, type CropCategory } from "../crop/crop.model.js";

export const BATCH_STATUSES = [
  "open",
  "dispatched",
  "delivered",
  "cancelled",
] as const;

export type BatchStatus = (typeof BATCH_STATUSES)[number];

export interface IBatch {
  cropId: mongoose.Types.ObjectId;
  cropName: string;
  category: CropCategory;
  title: string;
  image?: string; 
  pricePerKg: number;
  minOrderKg: number;
  totalKg: number;
  availableKg: number;
  harvestDate: Date;
  deliveryWindow: string;
  location: {
    district: string;
    address: string;
  };
  operatorName: string;
  operatorEmail: string;
  farmName?: string;
  status: BatchStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

const batchSchema = new mongoose.Schema<IBatch>(
  {
    cropId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Crop",
      required: true,
    },
    cropName: { type: String, required: true, trim: true },
    category: { type: String, required: true, enum: CROP_CATEGORIES },
    title: { type: String, required: true, trim: true },
    image: { type: String, trim: true },
    pricePerKg: { type: Number, required: true, min: 0 },
    minOrderKg: { type: Number, required: true, min: 1 },
    totalKg: { type: Number, required: true, min: 1 },
    availableKg: { type: Number, required: true, min: 0 },
    harvestDate: { type: Date, required: true },
    deliveryWindow: { type: String, required: true, trim: true },
    location: {
      district: { type: String, required: true, trim: true },
      address: { type: String, required: true, trim: true },
    },
    operatorName: { type: String, required: true, trim: true },
    operatorEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    farmName: { type: String, trim: true },
    status: {
      type: String,
      enum: BATCH_STATUSES,
      default: "open",
    },
  },
  {
    timestamps: true,
    collection: "batches",
  }
);

batchSchema.index({ status: 1, cropId: 1, harvestDate: 1 });

export const Batch =
  (mongoose.models.Batch as mongoose.Model<IBatch>) ||
  mongoose.model<IBatch>("Batch", batchSchema);
