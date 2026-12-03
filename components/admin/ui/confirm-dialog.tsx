"use client"

import * as React from "react"
import { AlertTriangle, Loader2 } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * Confirmation step for destructive or high-impact actions. Optionally asks
 * the user to type a word, for irreversible operations.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  tone = "danger",
  requireText,
  pending,
  onConfirm,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: React.ReactNode
  confirmLabel: string
  tone?: "danger" | "primary"
  requireText?: string
  pending?: boolean
  onConfirm: () => void
  children?: React.ReactNode
}) {
  const [typed, setTyped] = React.useState("")
  const blocked = Boolean(requireText && typed.trim() !== requireText)
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setTyped("")
        onOpenChange(next)
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-start gap-3">
            <span className={cn("mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full", tone === "danger" ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary")}>
              <AlertTriangle className="size-4.5" />
            </span>
            <div>
              <DialogTitle className="text-base font-semibold text-ink">{title}</DialogTitle>
              <DialogDescription className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">{description}</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        {children}
        {requireText && (
          <label className="block space-y-1.5 text-[13px]">
            <span className="text-muted-foreground">
              Type <span className="font-mono font-semibold text-ink">{requireText}</span> to confirm
            </span>
            <input
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
              className="h-10 w-full rounded-lg border border-[#dbe2ee] px-3 text-sm outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15"
            />
          </label>
        )}
        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" className="rounded-lg" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button
            className={cn("rounded-lg", tone === "danger" && "bg-destructive text-white hover:bg-destructive/90")}
            onClick={onConfirm}
            disabled={pending || blocked}
          >
            {pending && <Loader2 className="size-4 animate-spin" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
