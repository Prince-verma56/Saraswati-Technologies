import { z } from "zod"
import { isPermissionKey, type PermissionKey } from "@/lib/admin/permissions"
import { emailSchema, personNameSchema } from "./auth"

export const inviteUserSchema = z.object({
  name: personNameSchema,
  email: emailSchema,
  roleId: z.uuid("Choose a role."),
})
export type InviteUserInput = z.input<typeof inviteUserSchema>

export const updateUserSchema = z.object({
  id: z.uuid(),
  name: personNameSchema,
  roleId: z.uuid("Choose a role."),
})
export type UpdateUserInput = z.input<typeof updateUserSchema>

export const userIdSchema = z.object({ id: z.uuid() })

const permissionListSchema = z
  .array(z.string())
  .max(200)
  .transform((keys, context) => {
    const invalid = keys.filter((key) => !isPermissionKey(key))
    if (invalid.length) context.addIssue({ code: "custom", message: `Unknown permissions: ${invalid.join(", ")}` })
    return [...new Set(keys.filter(isPermissionKey))] as PermissionKey[]
  })

export const roleInputSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(2, "Enter a role name.").max(80),
  description: z.string().trim().max(300),
  permissions: permissionListSchema,
})
export type RoleInput = z.input<typeof roleInputSchema>
