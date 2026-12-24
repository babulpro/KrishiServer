import { z } from "zod";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "./order.model.js";

export const createOrderSchema = z
  .object({
    batchId: z.string().trim().min(1, "batchId is required"),
    quantityKg: z.coerce.number().int().positive("quantityKg must be a positive integer"),
    phone: z.string().trim().min(1).optional(),
    address: z.string().trim().min(1).optional(),
  })
  .strict();

export const listMyOrdersQuerySchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
});

export const listOperatorOrdersQuerySchema = z.object({
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type ListMyOrdersQuery = z.infer<typeof listMyOrdersQuerySchema>;
export type ListOperatorOrdersQuery = z.infer<
  typeof listOperatorOrdersQuerySchema
>;
