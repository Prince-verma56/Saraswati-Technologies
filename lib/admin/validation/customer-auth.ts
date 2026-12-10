import { z } from "zod"

/**
 * What a customer may submit to the authentication endpoints.
 *
 * Note what is absent: any status, role or verification field. An account's
 * privileges and its verified state are set by the server from what it can
 * prove, never from what the browser claims, so there is no field here to
 * tamper with.
 */

const email = z.string().trim().toLowerCase().max(254).pipe(z.email("Please enter a valid e-mail address."))

/**
 * Length is the requirement that actually matters, so it carries the weight.
 * The full policy — repetition, the address and name appearing inside the
 * password — is applied on the server by `passwordPolicyError`, the same
 * function the administrator side uses, so the two cannot drift apart.
 */
const password = z
  .string()
  .min(12, "Use at least 12 characters.")
  .max(128, "That password is too long.")

const phone = z
  .string()
  .trim()
  .max(30)
  .refine((value) => value === "" || /^\+?[\d\s()-]{7,}$/.test(value), "Please enter a valid phone number.")

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Please enter your name.").max(120),
    email,
    phone,
    company: z.string().trim().max(160),
    password,
    confirmPassword: z.string(),
    /** Honeypot: hidden from people; bots tend to fill it. */
    website: z.string().max(200).optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Both passwords must match.",
    path: ["confirmPassword"],
  })

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password.").max(128),
  remember: z.boolean().optional(),
})

export const forgotPasswordSchema = z.object({ email })

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(16).max(128),
    password,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Both passwords must match.",
    path: ["confirmPassword"],
  })

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password.").max(128),
    password,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Both passwords must match.",
    path: ["confirmPassword"],
  })

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(120),
  phone,
  company: z.string().trim().max(160),
})

export const resendVerificationSchema = z.object({ email })

export type RegisterInput = z.input<typeof registerSchema>
export type SignInInput = z.input<typeof signInSchema>

/**
 * Where a customer may be sent after signing in.
 *
 * Only a path on this site, and never one that could be read as another
 * origin. `//evil.example` and `https://evil.example` are both rejected, which
 * is the whole open-redirect class. Anything unrecognised becomes the account
 * page rather than an error, because a bad `next` is not worth a dead end.
 */
export function safeRedirect(next: string | null | undefined, fallback = "/account"): string {
  if (!next) return fallback
  const value = next.trim()
  if (!value.startsWith("/")) return fallback
  // "//host" and "/\host" are protocol-relative URLs, not local paths.
  if (value.startsWith("//") || value.startsWith("/\\")) return fallback
  if (/[\r\n]/.test(value)) return fallback
  return value
}
