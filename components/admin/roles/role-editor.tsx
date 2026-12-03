"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Loader2, Lock, Plus, Save, ShieldAlert, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { createRoleAction, deleteRoleAction, updateRoleAction } from "@/app/admin/_actions/users"
import { ACTION_LABELS, PERMISSION_ACTIONS, PERMISSION_RESOURCES, type PermissionKey, type PermissionResource } from "@/lib/admin/permissions"
import { cn } from "@/lib/utils"
import { ConfirmDialog } from "../ui/confirm-dialog"
import { FormError, TextAreaField, TextField } from "../ui/fields"
import { Badge } from "../ui/primitives"
import { useAdminAction } from "../ui/use-admin-action"

export interface RoleView {
  id: string
  name: string
  description: string
  isSystem: boolean
  isSuperAdmin: boolean
  userCount: number
  permissions: PermissionKey[]
}

const RESOURCES = Object.entries(PERMISSION_RESOURCES) as [PermissionResource, (typeof PERMISSION_RESOURCES)[PermissionResource]][]

/**
 * Permission matrix. Checkboxes the signed-in administrator may not grant are
 * disabled (the server applies the same rules and is authoritative).
 */
export function RoleEditor({ role, actor, canEdit, canDelete }: { role: RoleView; actor: { isSuperAdmin: boolean; permissions: PermissionKey[]; roleId: string }; canEdit: boolean; canDelete: boolean }) {
  const router = useRouter()
  const [values, setValues] = React.useState({ name: role.name, description: role.description, permissions: role.permissions })
  const [confirmDelete, setConfirmDelete] = React.useState(false)
  const { run, pending, fieldErrors, formError } = useAdminAction()
  const isOwnRole = role.id === actor.roleId && !actor.isSuperAdmin
  const editable = canEdit && !role.isSuperAdmin && !isOwnRole
  const dirty = JSON.stringify({ ...values, permissions: [...values.permissions].sort() }) !== JSON.stringify({ name: role.name, description: role.description, permissions: [...role.permissions].sort() })
  const granted = new Set(values.permissions)

  const grantable = (key: PermissionKey, sensitive: boolean) => actor.isSuperAdmin || (!sensitive && actor.permissions.includes(key))
  const toggle = (key: PermissionKey) =>
    setValues((current) => ({ ...current, permissions: granted.has(key) ? current.permissions.filter((item) => item !== key) : [...current.permissions, key] }))
  const toggleRow = (resource: PermissionResource, on: boolean) => {
    const definition = PERMISSION_RESOURCES[resource]
    const keys = definition.actions.map((action) => `${resource}.${action}` as PermissionKey).filter((key) => grantable(key, Boolean((definition as { sensitive?: boolean }).sensitive)))
    setValues((current) => ({ ...current, permissions: on ? [...new Set([...current.permissions, ...keys])] : current.permissions.filter((key) => !keys.includes(key)) }))
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void run(() => updateRoleAction({ id: role.id, ...values }))
      }}
      className="space-y-5"
    >
      <FormError message={formError} />
      {role.isSuperAdmin && (
        <p className="flex items-start gap-2.5 rounded-xl border border-[#dcd3ff] bg-[#f6f3ff] p-3.5 text-[13px] text-[#4a3fa6]">
          <Lock className="mt-0.5 size-4 shrink-0" /> The Super Admin role always holds every permission, including administrators, roles and audit logs. It cannot be edited or deleted.
        </p>
      )}
      {isOwnRole && (
        <p className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-[13px] text-amber-900">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" /> This is your own role. To prevent self-escalation, another administrator must change it.
        </p>
      )}
      <fieldset disabled={!editable || pending} className="grid gap-4 md:grid-cols-2">
        <TextField
          label="Role name"
          value={values.name}
          onValueChange={(name) => setValues((current) => ({ ...current, name }))}
          maxLength={80}
          disabled={role.isSystem || !editable}
          hint={role.isSystem ? "System role names are fixed." : undefined}
          error={fieldErrors.name?.[0]}
        />
        <TextAreaField label="Description" value={values.description} onValueChange={(description) => setValues((current) => ({ ...current, description }))} maxLength={300} rows={2} error={fieldErrors.description?.[0]} />
      </fieldset>

      <div className="overflow-x-auto rounded-xl border border-[#e3e8f2]">
        <table className="w-full min-w-[720px] border-collapse text-left text-[13px]">
          <caption className="sr-only">Permissions for {role.name}</caption>
          <thead>
            <tr className="bg-[#f8fafd]">
              <th scope="col" className="border-b border-[#edf1f7] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6a7590]">
                Module
              </th>
              {PERMISSION_ACTIONS.map((action) => (
                <th key={action} scope="col" className="border-b border-[#edf1f7] px-2 py-2.5 text-center text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6a7590]">
                  {ACTION_LABELS[action]}
                </th>
              ))}
              <th scope="col" className="border-b border-[#edf1f7] px-2 py-2.5 text-center text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6a7590]">
                All
              </th>
            </tr>
          </thead>
          <tbody>
            {RESOURCES.map(([resource, definition]) => {
              const sensitive = Boolean((definition as { sensitive?: boolean }).sensitive)
              const keys = definition.actions.map((action) => `${resource}.${action}` as PermissionKey)
              const all = role.isSuperAdmin || keys.every((key) => granted.has(key))
              return (
                <tr key={resource} className="border-b border-[#f0f3f8] last:border-b-0 hover:bg-[#fafbfe]">
                  <th scope="row" className="px-4 py-2.5 font-medium text-ink">
                    <span className="flex items-center gap-2">
                      {definition.label}
                      {sensitive && <Badge tone="red" dot={false}>Sensitive</Badge>}
                    </span>
                    <span className="block text-[11.5px] font-normal text-muted-foreground">{definition.description}</span>
                  </th>
                  {PERMISSION_ACTIONS.map((action) => {
                    const applicable = (definition.actions as readonly string[]).includes(action)
                    const key = `${resource}.${action}` as PermissionKey
                    if (!applicable) {
                      return (
                        <td key={action} className="px-2 py-2.5 text-center text-[#d3dae6]" aria-hidden="true">
                          —
                        </td>
                      )
                    }
                    const checked = role.isSuperAdmin || granted.has(key)
                    const allowed = editable && grantable(key, sensitive)
                    return (
                      <td key={action} className="px-2 py-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!allowed}
                          onChange={() => toggle(key)}
                          aria-label={`${ACTION_LABELS[action]} ${definition.label}`}
                          className={cn("size-4 rounded accent-primary", !allowed && "cursor-not-allowed opacity-60")}
                        />
                      </td>
                    )
                  })}
                  <td className="px-2 py-2.5 text-center">
                    <input
                      type="checkbox"
                      checked={all}
                      disabled={!editable}
                      onChange={(event) => toggleRow(resource, event.target.checked)}
                      aria-label={`All ${definition.label} permissions`}
                      className="size-4 rounded accent-brand-violet"
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {!actor.isSuperAdmin && editable && <p className="text-[12.5px] text-muted-foreground">You can only grant non-sensitive permissions that you hold yourself.</p>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        {canDelete && !role.isSystem ? (
          <Button type="button" variant="ghost" className="rounded-lg text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setConfirmDelete(true)} disabled={pending || role.userCount > 0} title={role.userCount > 0 ? "Reassign its administrators first" : undefined}>
            <Trash2 className="size-4" /> Delete role
          </Button>
        ) : (
          <span />
        )}
        {editable && (
          <div className="flex gap-2">
            <Button type="button" variant="ghost" className="rounded-lg" disabled={!dirty || pending} onClick={() => setValues({ name: role.name, description: role.description, permissions: role.permissions })}>
              Reset
            </Button>
            <Button type="submit" className="rounded-lg" disabled={!dirty || pending}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save role
            </Button>
          </div>
        )}
      </div>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete the role “${role.name}”?`}
        description="The role and its permission set are removed. This is recorded in the audit log."
        confirmLabel="Delete role"
        pending={pending}
        onConfirm={() => void run(() => deleteRoleAction({ id: role.id }), { refresh: false, onSuccess: () => { router.replace("/admin/roles"); router.refresh() } })}
      />
    </form>
  )
}

export function CreateRoleButton() {
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const [values, setValues] = React.useState({ name: "", description: "" })
  const { run, pending, fieldErrors, formError } = useAdminAction()
  return (
    <>
      <Button className="rounded-lg" onClick={() => setOpen(true)}>
        <Plus className="size-4" /> New role
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-ink">Create a role</DialogTitle>
            <DialogDescription className="text-[13px] text-muted-foreground">It starts with no permissions; choose them in the matrix next.</DialogDescription>
          </DialogHeader>
          <form
            id="create-role"
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              void run(() => createRoleAction({ ...values, permissions: [] }), {
                refresh: false,
                onSuccess: (data) => {
                  setOpen(false)
                  setValues({ name: "", description: "" })
                  if (data) router.push(`/admin/roles?role=${data.id}`)
                  router.refresh()
                },
              })
            }}
          >
            <FormError message={formError} />
            <TextField label="Role name" value={values.name} onValueChange={(name) => setValues((current) => ({ ...current, name }))} maxLength={80} error={fieldErrors.name?.[0]} required autoFocus />
            <TextAreaField label="Description" value={values.description} onValueChange={(description) => setValues((current) => ({ ...current, description }))} maxLength={300} rows={2} />
          </form>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" className="rounded-lg" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="create-role" className="rounded-lg" disabled={pending}>
              {pending && <Loader2 className="size-4 animate-spin" />} Create role
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
