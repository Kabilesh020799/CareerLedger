import { z } from 'zod'
import { signupSchema } from './signup.schema'

/** Administrator form contract for editing another account's identity fields. */
export const adminUserDetailsSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  username: z
    .string()
    .trim()
    .max(32)
    .refine(
      (value) => value === '' || (value.length >= 3 && /^[a-zA-Z0-9_-]+$/.test(value)),
      'Use 3-32 letters, numbers, underscores, or hyphens. Leave empty to clear.',
    ),
  email: z.string().trim().email('Enter a valid email address').max(254),
})

/** Administrator form contract for replacing another account's password. */
export const adminPasswordSchema = z.object({
  password: signupSchema.shape.password,
  confirmPassword: z.string(),
}).refine((input) => input.password === input.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
})

export type AdminUserDetailsInput = z.infer<typeof adminUserDetailsSchema>
export type AdminPasswordInput = z.infer<typeof adminPasswordSchema>
