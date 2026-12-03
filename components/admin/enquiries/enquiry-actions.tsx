"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { CheckCircle2, CircleDot, Loader2, MessageSquarePlus, RotateCcw, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { addEnquiryNoteAction, changeEnquiryStatusAction, deleteEnquiryAction } from "@/app/admin/_actions/enquiries"
import type { EnquiryStatus } from "@/lib/admin/validation/enquiry"
import { ConfirmDialog } from "../ui/confirm-dialog"
import { inputClass } from "../ui/fields"
import { useAdminAction } from "../ui/use-admin-action"
import { cn } from "@/lib/utils"

const TRANSITIONS: { status: EnquiryStatus; label: string; icon: typeof CircleDot }[] = [
  { status: "new", label: "Mark new", icon: RotateCcw },
  { status: "in_progress", label: "Mark in progress", icon: CircleDot },
  { status: "closed", label: "Mark closed", icon: CheckCircle2 },
]

export function EnquiryStatusControls({ id, status, canEdit, canDelete, reference }: { id: string; status: EnquiryStatus; canEdit: boolean; canDelete: boolean; reference: string }) {
  const router = useRouter()
  const { run, pending } = useAdminAction()
  const [confirmDelete, setConfirmDelete] = React.useState(false)
  return (
    <div className="grid gap-2">
      {canEdit &&
        TRANSITIONS.filter((transition) => transition.status !== status).map((transition) => (
          <Button
            key={transition.status}
            type="button"
            variant={transition.status === "closed" ? "default" : "outline"}
            className="justify-start rounded-lg"
            disabled={pending}
            onClick={() => void run(() => changeEnquiryStatusAction({ id, status: transition.status }))}
          >
            {pending ? <Loader2 className="size-4 animate-spin" /> : <transition.icon className="size-4" />}
            {transition.label}
          </Button>
        ))}
      {canDelete && (
        <>
          <Button type="button" variant="ghost" size="sm" className="justify-start rounded-lg text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="size-3.5" /> Delete permanently
          </Button>
          <ConfirmDialog
            open={confirmDelete}
            onOpenChange={setConfirmDelete}
            title={`Permanently delete ${reference}?`}
            description="Use this for data-deletion requests. The enquiry, its notes and status history are erased and cannot be recovered. The deletion itself is recorded in the audit log."
            confirmLabel="Delete permanently"
            requireText={reference}
            pending={pending}
            onConfirm={() => void run(() => deleteEnquiryAction({ id }), { refresh: false, onSuccess: () => router.replace("/admin/enquiries") })}
          />
        </>
      )}
    </div>
  )
}

export function EnquiryNoteForm({ id }: { id: string }) {
  const [body, setBody] = React.useState("")
  const { run, pending, fieldErrors } = useAdminAction()
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void run(() => addEnquiryNoteAction({ id, body }), { onSuccess: () => setBody("") })
      }}
      className="space-y-2"
    >
      <label htmlFor="enquiry-note" className="sr-only">
        Internal note
      </label>
      <textarea
        id="enquiry-note"
        rows={3}
        value={body}
        maxLength={2000}
        onChange={(event) => setBody(event.target.value)}
        placeholder="Add an internal note (not visible to the customer)…"
        className={cn(inputClass, "py-2.5")}
      />
      {fieldErrors.body && <p className="text-[12.5px] font-medium text-destructive">{fieldErrors.body[0]}</p>}
      <div className="flex justify-end">
        <Button type="submit" size="sm" className="rounded-lg" disabled={pending || body.trim() === ""}>
          {pending ? <Loader2 className="size-3.5 animate-spin" /> : <MessageSquarePlus className="size-3.5" />}
          Add note
        </Button>
      </div>
    </form>
  )
}
