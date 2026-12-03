"use client"

import * as React from "react"
import { ArrowDown, ArrowUp, GripVertical, ListOrdered, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { ActionResult } from "@/lib/admin/action-result"
import { cn } from "@/lib/utils"
import { move } from "../ui/list-editors"
import { StatusBadge } from "../ui/primitives"
import { useAdminAction } from "../ui/use-admin-action"

/**
 * Drag-and-drop ordering with full keyboard alternatives (move up/down
 * buttons), saved in one request. Order is what the public site shows.
 */
export function ReorderDialog({
  items,
  label,
  save,
}: {
  items: { id: string; title: string; status: string }[]
  label: string
  save: (input: { ids: string[] }) => Promise<ActionResult>
}) {
  const [open, setOpen] = React.useState(false)
  const [order, setOrder] = React.useState(items)
  const [dragIndex, setDragIndex] = React.useState<number | null>(null)
  const { run, pending } = useAdminAction()

  return (
    <>
      <Button type="button" variant="outline" className="rounded-lg" onClick={() => {
          setOrder(items)
          setOpen(true)
        }} disabled={items.length < 2}>
        <ListOrdered className="size-4" /> Reorder
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-ink">Reorder {label}</DialogTitle>
            <DialogDescription className="text-[13px] text-muted-foreground">Drag items, or use the arrow buttons. The public site follows this order.</DialogDescription>
          </DialogHeader>
          <ol className="-mx-1 min-h-0 flex-1 space-y-1.5 overflow-y-auto px-1">
            {order.map((item, index) => (
              <li
                key={item.id}
                draggable
                onDragStart={() => setDragIndex(index)}
                onDragOver={(event) => {
                  event.preventDefault()
                  if (dragIndex === null || dragIndex === index) return
                  setOrder((current) => move(current, dragIndex, index))
                  setDragIndex(index)
                }}
                onDragEnd={() => setDragIndex(null)}
                className={cn(
                  "flex items-center gap-2 rounded-lg border bg-white px-2.5 py-2 transition-shadow",
                  dragIndex === index ? "border-primary shadow-[0_6px_16px_-8px_rgba(23,107,255,0.6)]" : "border-[#e3e8f2]"
                )}
              >
                <GripVertical aria-hidden="true" className="size-4 shrink-0 cursor-grab text-[#b4bfd4]" />
                <span className="w-6 shrink-0 text-right font-mono text-xs text-muted-foreground">{index + 1}</span>
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-ink">{item.title}</span>
                <StatusBadge status={item.status} />
                <Button type="button" variant="ghost" size="icon-sm" className="rounded-md" disabled={index === 0} onClick={() => setOrder((current) => move(current, index, index - 1))} aria-label={`Move ${item.title} up`}>
                  <ArrowUp className="size-3.5" />
                </Button>
                <Button type="button" variant="ghost" size="icon-sm" className="rounded-md" disabled={index === order.length - 1} onClick={() => setOrder((current) => move(current, index, index + 1))} aria-label={`Move ${item.title} down`}>
                  <ArrowDown className="size-3.5" />
                </Button>
              </li>
            ))}
          </ol>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button type="button" variant="outline" className="rounded-lg" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              className="rounded-lg"
              disabled={pending}
              onClick={() => run(() => save({ ids: order.map((item) => item.id) }), { onSuccess: () => setOpen(false) })}
            >
              {pending && <Loader2 className="size-4 animate-spin" />}
              Save order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
