import { z } from "zod";
import { passwordSignupSchema } from "./auth.validator";

export const adminUserListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().max(200).optional(),
});

export const adminUserIdSchema = z.string().trim().min(1).max(64);

export const adminUpdateUserSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  username: z
    .string()
    .trim()
    .max(32)
    .refine(
      (value) => value === "" || (value.length >= 3 && /^[a-zA-Z0-9_-]+$/.test(value)),
      "Username must be 3-32 characters using letters, numbers, underscores, or hyphens",
    )
    .transform((value) => (value === "" ? null : value.toLowerCase())),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(254),
});

export const adminSetPasswordSchema = z.object({
  password: passwordSignupSchema.shape.password,
});

export const adminGmailSyncAccessSchema = z
  .object({
    enabled: z.boolean(),
  })
  .strict();

export type AdminUserListQuery = z.infer<typeof adminUserListQuerySchema>;
export type AdminGmailSyncAccessInput = z.infer<typeof adminGmailSyncAccessSchema>;
export type AdminUpdateUserInput = z.infer<typeof adminUpdateUserSchema>;
export type AdminSetPasswordInput = z.infer<typeof adminSetPasswordSchema>;
