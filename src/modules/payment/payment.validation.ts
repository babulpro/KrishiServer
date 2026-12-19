import { z } from "zod";
import { PAYMENT_RECORD_STATUSES } from "./payment.model.js";

export const listPaymentsQuerySchema = z.object({
  status: z.enum(PAYMENT_RECORD_STATUSES).optional(),
});

export type ListPaymentsQuery = z.infer<typeof listPaymentsQuerySchema>;
