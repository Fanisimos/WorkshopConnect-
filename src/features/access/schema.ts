import { z } from "zod";

export const accessRequestSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(10, "Tell us a little more (at least 10 characters).")
    .max(500, "Keep it to 500 characters or fewer."),
});
