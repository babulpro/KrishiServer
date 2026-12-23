import { z } from "zod";

const historyMessageSchema = z
  .object({
    role: z.enum(["user", "assistant"]),
    content: z
      .string()
      .trim()
      .min(1, "History message cannot be empty")
      .max(1000, "History message is too long"),
  })
  .strict();

export const harvestAssistantSchema = z
  .object({
    message: z.string().trim().min(1, "Message is required").max(500, "Message is too long"),
    history: z
      .array(historyMessageSchema)
      .max(8, "Too many history messages")
      .optional(),
  })
  .strict();

export type HarvestAssistantInput = z.infer<typeof harvestAssistantSchema>;
