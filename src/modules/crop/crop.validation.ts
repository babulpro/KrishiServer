import { z } from "zod";
import { CROP_CATEGORIES } from "./crop.model.js";

export const createCropSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required"),
    category: z.enum(CROP_CATEGORIES),
    image: z.string().trim().url("Image must be a valid URL").optional(),
    season: z.string().trim().min(1).optional(),
    description: z.string().trim().min(1).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const updateCropSchema = z
  .object({
    name: z.string().trim().min(1, "Name cannot be empty").optional(),
    category: z.enum(CROP_CATEGORIES).optional(),
    image: z.string().trim().url("Image must be a valid URL").optional(),
    season: z.string().trim().min(1).optional(),
    description: z.string().trim().min(1).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

export const listCropsQuerySchema = z.object({
  category: z.enum(CROP_CATEGORIES).optional(),
  isActive: z.enum(["true", "false"]).optional(),
});

export type CreateCropInput = z.infer<typeof createCropSchema>;
export type UpdateCropInput = z.infer<typeof updateCropSchema>;
export type ListCropsQuery = z.infer<typeof listCropsQuerySchema>;
