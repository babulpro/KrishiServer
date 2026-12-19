import { z } from "zod";

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1, "Name cannot be empty").optional(),
    image: z.string().trim().url("Image must be a valid URL").optional(),
    phone: z.string().trim().min(1, "Phone cannot be empty").optional(),
    district: z.string().trim().min(1, "District cannot be empty").optional(),
    address: z.string().trim().min(1, "Address cannot be empty").optional(),
    farmName: z.string().trim().min(1, "Farm name cannot be empty").optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one profile field is required",
  });

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
