import { z } from "zod";
import { CROP_CATEGORIES } from "../crop/crop.model.js";
import { BATCH_STATUSES } from "./batch.model.js";

export const createBatchSchema = z
  .object({
    cropId: z.string().trim().min(1, "cropId is required"),
    title: z.string().trim().min(1, "Title is required"),
    image: z.string().trim().url("image must be a valid URL").optional(), 
    pricePerKg: z.coerce.number().positive("pricePerKg must be greater than 0"),
    minOrderKg: z.coerce
      .number()
      .int()
      .positive("minOrderKg must be a positive integer"),
    totalKg: z.coerce.number().int().positive("totalKg must be a positive integer"),
    harvestDate: z.coerce.date().refine((d) => !Number.isNaN(d.getTime()), {
      message: "Invalid harvestDate",
    }),
    deliveryWindow: z.string().trim().min(1, "deliveryWindow is required"),
    location: z
      .object({
        district: z.string().trim().min(1, "District is required"),
        address: z.string().trim().min(1, "Address is required"),
      })
      .strict(),
  })
  .strict()
  .refine((data) => data.minOrderKg <= data.totalKg, {
    message: "minOrderKg cannot be greater than totalKg",
    path: ["minOrderKg"],
  });

export const listBatchesQuerySchema = z.object({
  search: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined)),
  cropId: z
    .string()
    .trim()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid cropId")
    .optional(),
  category: z.enum(CROP_CATEGORIES).optional(),
  district: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined)),
  sort: z.enum(["price-asc", "price-desc", "harvest-soonest"]).optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(50).optional(),
});

export const adminListBatchesQuerySchema = z.object({
  status: z.enum(BATCH_STATUSES).optional(),
});

export const updateBatchSchema = z
  .object({
    title: z.string().trim().min(1, "Title cannot be empty").optional(),
    pricePerKg: z.coerce.number().positive("pricePerKg must be greater than 0").optional(),
     image: z.string().trim().url("image must be a valid URL").optional(),
    minOrderKg: z.coerce
      .number()
      .int()
      .positive("minOrderKg must be a positive integer")
      .optional(),
    totalKg: z.coerce.number().int().positive("totalKg must be a positive integer").optional(),
    harvestDate: z.coerce
      .date()
      .refine((d) => !Number.isNaN(d.getTime()), { message: "Invalid harvestDate" })
      .optional(),
    deliveryWindow: z.string().trim().min(1, "deliveryWindow cannot be empty").optional(),
    location: z
      .object({
        district: z.string().trim().min(1, "District cannot be empty").optional(),
        address: z.string().trim().min(1, "Address cannot be empty").optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

export const updateBatchStatusSchema = z
  .object({
    status: z.enum(["dispatched", "delivered", "cancelled"]),
  })
  .strict();

export type CreateBatchInput = z.infer<typeof createBatchSchema>;
export type ListBatchesQuery = z.infer<typeof listBatchesQuerySchema>;
export type AdminListBatchesQuery = z.infer<typeof adminListBatchesQuerySchema>;
export type UpdateBatchInput = z.infer<typeof updateBatchSchema>;
export type UpdateBatchStatusInput = z.infer<typeof updateBatchStatusSchema>;
