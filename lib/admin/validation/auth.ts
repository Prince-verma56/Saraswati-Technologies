import { z } from "zod"

/** Shared by the login/setup forms (inline validation) and the server (authoritative). */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Enter your e-mail address.")
  .max(254, "E-mail address is too long.")
  .pipe(z.email("Enter a valid e-mail address."))

export const passwordInputSchema = z.string().min(1, "Enter your password.").max(128, "Password is too long.")

export const newPasswordSchema = z
  .string()
  .min(12, "Use at least 12 characters.")
  .max(128, "Use at most 128 characters.")

export const personNameSchema = z.string().trim().min(2, "Enter a name.").max(120, "Name is too long.")

export const loginSchema = z.object({
  email: emailSchema,
  password: passwordInputSchema,
  remember: z.boolean().default(false),
  next: z.string().max(300).optional(),
})
export type LoginInput = z.input<typeof loginSchema>

export const setupSchema = z
  .object({
    setupToken: z.string().trim().min(1, "Enter the setup token from the server configuration.").max(200),
    name: personNameSchema,
    email: emailSchema,
    password: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  })
export type SetupInput = z.input<typeof setupSchema>

export const setPasswordSchema = z
  .object({
    token: z.string().min(32).max(128),
    password: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  })
export type SetPasswordInput = z.input<typeof setPasswordSchema>

export const forgotPasswordSchema = z.object({ email: emailSchema })

export const changePasswordSchema = z
  .object({
    currentPassword: passwordInputSchema,
    password: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  })
export type ChangePasswordInput = z.input<typeof changePasswordSchema>
