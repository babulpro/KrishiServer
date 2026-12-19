import { z } from "zod";

export const listUsersQuerySchema = z.object({
  role: z.enum(["user", "operator", "admin"]).optional(),
});

export const verifyOperatorSchema = z
  .object({
    isVerified: z.boolean(),
  })
  .strict();

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type VerifyOperatorInput = z.infer<typeof verifyOperatorSchema>;
