import { z } from "zod";

export const createSubscriptionCheckoutSchema = z.object({
  plan: z.enum(["monthly", "yearly"]),
});

export type CreateSubscriptionCheckoutInput = z.infer<
  typeof createSubscriptionCheckoutSchema
>;
