import { z } from "zod";

export const harvestAssistantSchema = z
  .object({
    message: z.string().trim().min(1, "Message is required").max(500, "Message is too long"),
  })
  .strict();

export type HarvestAssistantInput = z.infer<typeof harvestAssistantSchema>;
