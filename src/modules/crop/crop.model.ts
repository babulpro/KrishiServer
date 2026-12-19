import mongoose from "mongoose";

export const CROP_CATEGORIES = [
  "Fruit",
  "Vegetable",
  "Rice & Grain",
  "Fish",
  "Honey & Dairy",
  "Spice",
] as const;

export type CropCategory = (typeof CROP_CATEGORIES)[number];

export interface ICrop {
  name: string;
  category: CropCategory;
  image?: string;
  season?: string;
  description?: string;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

const cropSchema = new mongoose.Schema<ICrop>(
  {
    name: { type: String, required: true, trim: true, unique: true },
    category: { type: String, required: true, enum: CROP_CATEGORIES },
    image: { type: String, trim: true },
    season: { type: String, trim: true },
    description: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    collection: "crops",
  }
);

export const Crop =
  (mongoose.models.Crop as mongoose.Model<ICrop>) ||
  mongoose.model<ICrop>("Crop", cropSchema);
