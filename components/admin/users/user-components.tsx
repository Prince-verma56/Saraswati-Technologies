"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Check, Copy, KeyRound, Link2, Loader2, LogOut, Pause, Play, Save, UserPlus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { inviteUserAction, issueResetLinkAction, resendInvitationAction, revokeUserSessionsAction, setUserSuspendedAction, updateUserAction } from "@/app/admin/_actions/users"
import { ConfirmDialog } from "../ui/confirm-dialog"
import { FormError, SelectField, TextField } from "../ui/fields"
import { useAdminAction } from "../ui/use-admin-action"

export interface RoleOption {
  id: string
  name: string
  assignable: boolean
}

/** Shows a single-use link once, with copy, and the handling guidance. */
export function OneTimeLink({ url, kind }: { url: string; kind: "invitation" | "reset" }) {
  const [copied, setCopied] = React.useState(false)
  return (
    <div className="space-y-2 rounded-xl border border-primary/25 bg-[#f3f7ff] p-3.5">
      <p className="text-[13px] font-semibold text-deep-blue">{kind === "invitation" ? "Invitation link (valid 72 hours, single use)" : "Password reset link (valid 60 minutes, single use)"}</p>
      <div className="flex gap-2">
        <input readOnly value={url} onFocus={(event) => event.target.select()} aria-label="One-time link" className="h-9 min-w-0 flex-1 rounded-lg border border-[#d3dcea] bg-white px-2.5 font-mono text-[12px] text-ink" />
        <Button
          type="button"
          size="sm"
          className="h-9 rounded-lg"
          onClick={async () => {
            await navigator.clipboard.writeText(url)
            setCopied(true)
            toast.success("Link copied.")
          }}
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <p className="text-[12px] text-[#4b5673]">This link is shown only now. Send it to the person through a trusted channel; anyone with it can set the password.</p>
    </div>
  )
}

export function InviteUserButton({ roles, autoOpen }: { roles: RoleOption[]; autoOpen?: boolean }) {
  const router = useRouter()
  const [open, setOpen] = React.useState(Boolean(autoOpen))
  const assignable = roles.filter((role) => role.assignable)
  const [values, setValues] = React.useState({ name: "", email: "", roleId: assignable.find((role) => role.name === "Editor")?.id ?? assignable[0]?.id ?? "" })
  const [result, setResult] = React.useState<{ url: string; emailed: boolean } | null>(null)
  const { run, pending, fieldErrors, formError } = useAdminAction()

  const close = (next: boolean) => {
    setOpen(next)
    if (!next) {
      setResult(null)
      setValues({ name: "", email: "", roleId: values.roleId })
    }
  }

  return (
    <>
      <Button className="rounded-lg" onClick={() => setOpen(true)}>
        <UserPlus className="size-4" /> Invite administrator
      </Button>
      <Dialog open={open} onOpenChange={close}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-ink">{result ? "Invitation ready" : "Invite an administrator"}</DialogTitle>
            <DialogDescription className="text-[13px] text-muted-foreground">
              {result ? (result.emailed ? "The invitation was e-mailed. You can also share the link below." : "E-mail delivery is not configured, so share this link yourself.") : "They set their own password through a single-use link. There is no public sign-up."}
            </DialogDescription>
          </DialogHeader>
          {result ? (
            <OneTimeLink url={result.url} kind="invitation" />
          ) : (
            <form
              id="invite-form"
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault()
                void run(() => inviteUserAction(values), {
                  onSuccess: (data) => {
                    if (data) setResult({ url: data.inviteUrl, emailed: data.emailed })
                    router.refresh()
                  },
                })
              }}
            >
              <FormError message={formError} />
              <TextField label="Full name" value={values.name} onValueChange={(name) => setValues((current) => ({ ...current, name }))} maxLength={120} error={fieldErrors.name?.[0]} required autoFocus />
              <TextField label="E-mail" type="email" value={values.email} onValueChange={(email) => setValues((current) => ({ ...current, email }))} maxLength={254} error={fieldErrors.email?.[0]} required />
              <SelectField
                label="Role"
                value={values.roleId}
                onValueChange={(roleId) => setValues((current) => ({ ...current, roleId }))}
                options={roles.map((role) => ({ value: role.id, label: role.assignable ? role.name : `${role.name} (not assignable by you)`, disabled: !role.assignable }))}
                error={fieldErrors.roleId?.[0]}
              />
            </form>
          )}
          <DialogFooter className="gap-2 sm:gap-2">
            {result ? (
              <Button className="rounded-lg" onClick={() => close(false)}>
                Done
              </Button>
            ) : (
              <>
                <Button variant="outline" className="rounded-lg" onClick={() => close(false)}>
                  Cancel
                </Button>
                <Button type="submit" form="invite-form" className="rounded-lg" disabled={pending}>
                  {pending && <Loader2 className="size-4 animate-spin" />} Create invitation
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function UserProfileForm({ user, roles, canEdit, isSelf }: { user: { id: string; name: string; roleId: string; isSuperAdmin: boolean }; roles: RoleOption[]; canEdit: boolean; isSelf: boolean }) {
  const [values, setValues] = React.useState({ name: user.name, roleId: user.roleId })
  const { run, pending, fieldErrors, formError } = useAdminAction()
  const dirty = values.name !== user.name || values.roleId !== user.roleId
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault()
        void run(() => updateUserAction({ id: user.id, ...values }))
      }}
    >
      <FormError message={formError} />
      <fieldset disabled={!canEdit || pending} className="grid gap-4 sm:grid-cols-2">
        <TextField label="Full name" value={values.name} onValueChange={(name) => setValues((current) => ({ ...current, name }))} maxLength={120} error={fieldErrors.name?.[0]} />
        <SelectField
          label="Role"
          value={values.roleId}
          disabled={isSelf}
          onValueChange={(roleId) => setValues((current) => ({ ...current, roleId }))}
          options={roles.map((role) => ({ value: role.id, label: role.name, disabled: !role.assignable && role.id !== user.roleId }))}
          error={fieldErrors.roleId?.[0]}
          hint={isSelf ? "You cannot change your own role." : "Changing the role signs the administrator out so new permissions apply cleanly."}
        />
      </fieldset>
      {canEdit && (
        <div className="flex justify-end">
          <Button type="submit" className="rounded-lg" disabled={!dirty || pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save
          </Button>
        </div>
      )}
    </form>
  )
}

export function UserAccessActions({ user, isSelf, canManage }: { user: { id: string; email: string; status: string }; isSelf: boolean; canManage: boolean }) {
  const { run, pending } = useAdminAction()
  const [link, setLink] = React.useState<{ url: string; kind: "invitation" | "reset" } | null>(null)
  const [confirm, setConfirm] = React.useState<null | "suspend" | "revoke" | "reset">(null)
  if (!canManage && !isSelf) return <p className="text-[13px] text-muted-foreground">You can view this account but not manage its access.</p>
  return (
    <div className="space-y-3">
      {link && <OneTimeLink url={link.url} kind={link.kind} />}
      <div className="grid gap-2">
        {canManage && user.status === "invited" && (
          <Button variant="outline" className="justify-start rounded-lg" disabled={pending} onClick={() => void run(() => resendInvitationAction({ id: user.id }), { onSuccess: (data) => data && setLink({ url: data.url, kind: "invitation" }) })}>
            <Link2 className="size-4" /> Create new invitation link
          </Button>
        )}
        {canManage && !isSelf && user.status === "active" && (
          <Button variant="outline" className="justify-start rounded-lg" disabled={pending} onClick={() => setConfirm("reset")}>
            <KeyRound className="size-4" /> Issue password reset link
          </Button>
        )}
        <Button variant="outline" className="justify-start rounded-lg" disabled={pending} onClick={() => setConfirm("revoke")}>
          <LogOut className="size-4" /> {isSelf ? "Sign out my other sessions" : "Revoke all sessions"}
        </Button>
        {canManage && !isSelf && (
          user.status === "suspended" ? (
            <Button variant="outline" className="justify-start rounded-lg" disabled={pending} onClick={() => void run(() => setUserSuspendedAction({ id: user.id, suspended: false }))}>
              <Play className="size-4" /> Reactivate account
            </Button>
          ) : (
            <Button variant="ghost" className="justify-start rounded-lg text-destructive hover:bg-destructive/10 hover:text-destructive" disabled={pending} onClick={() => setConfirm("suspend")}>
              <Pause className="size-4" /> Suspend account
            </Button>
          )
        )}
      </div>
      <ConfirmDialog
        open={confirm === "suspend"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Suspend ${user.email}?`}
        description="They are signed out everywhere immediately and cannot sign in until reactivated. Their history is kept."
        confirmLabel="Suspend"
        pending={pending}
        onConfirm={() => {
          void run(() => setUserSuspendedAction({ id: user.id, suspended: true }))
          setConfirm(null)
        }}
      />
      <ConfirmDialog
        open={confirm === "revoke"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={isSelf ? "Sign out your other sessions?" : "Revoke all sessions?"}
        description={isSelf ? "Every other browser where you are signed in is signed out. This session stays active." : "They are signed out on every device and must sign in again."}
        confirmLabel="Revoke sessions"
        tone="primary"
        pending={pending}
        onConfirm={() => {
          void run(() => revokeUserSessionsAction({ id: user.id }))
          setConfirm(null)
        }}
      />
      <ConfirmDialog
        open={confirm === "reset"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title="Issue a password reset link?"
        description="A single-use link valid for 60 minutes is created (and e-mailed if delivery is configured). Any earlier reset link stops working."
        confirmLabel="Create link"
        tone="primary"
        pending={pending}
        onConfirm={() => {
          void run(() => issueResetLinkAction({ id: user.id }), { onSuccess: (data) => data && setLink({ url: data.url, kind: "reset" }) })
          setConfirm(null)
        }}
      />
    </div>
  )
}
