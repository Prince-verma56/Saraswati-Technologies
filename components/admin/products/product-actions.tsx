"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Archive, Copy, ExternalLink, IndianRupee, Loader2, MoreHorizontal, Pencil, Trash2, Undo2, Upload } from "lucide-react"
import { toast } from "sonner"
import {
  deleteProductAction,
  duplicateProductAction,
  setProductStatusAction,
} from "@/app/admin/_actions/products"
import { ConfirmDialog } from "@/components/admin/ui/confirm-dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import type { ProductStatus } from "@/lib/admin/validation/product"

export interface ProductActionPermissions {
  canEdit: boolean
  canCreate: boolean
  canPublish: boolean
  canDelete: boolean
  canPrice: boolean
}

/**
 * Row and card actions for one product.
 *
 * Destructive steps go through a confirmation dialog, and deletion asks for the
 * product's name to be typed, because a product with no order history is gone
 * for good. Everything the menu offers is re-authorised on the server; hiding
 * an item here is a courtesy, not the control.
 */
export function ProductActions({
  id,
  slug,
  title,
  status,
  permissions,
  align = "end",
}: {
  id: string
  slug: string
  title: string
  status: ProductStatus
  permissions: ProductActionPermissions
  align?: "start" | "end"
}) {
  const router = useRouter()
  const [pending, startTransition] = React.useTransition()
  const [busy, setBusy] = React.useState(false)
  const [confirm, setConfirm] = React.useState<"archive" | "delete" | null>(null)

  const { canEdit, canCreate, canPublish, canDelete, canPrice } = permissions
  const working = pending || busy

  const run = async (work: () => Promise<{ ok: boolean; message?: string; error?: string }>, fallback: string) => {
    setBusy(true)
    const result = await work()
    setBusy(false)
    if (!result.ok) {
      toast.error(result.error ?? "That did not work.")
      return false
    }
    toast.success(result.message ?? fallback)
    setConfirm(null)
    startTransition(() => router.refresh())
    return true
  }

  const changeStatus = (next: ProductStatus) => void run(() => setProductStatusAction({ id, status: next }), "Status updated.")

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon-sm" className="rounded-lg" aria-label={`Actions for ${title}`} disabled={working}>
              {working ? <Loader2 className="size-4 animate-spin" /> : <MoreHorizontal className="size-4" />}
            </Button>
          }
        />
        <DropdownMenuContent align={align} className="w-56">
          <DropdownMenuItem render={<Link href={`/products/${slug}`} target="_blank" rel="noreferrer" />}>
            <ExternalLink className="size-4" />
            View on website
          </DropdownMenuItem>
          {canEdit && (
            <DropdownMenuItem render={<Link href={`/admin/products/${id}`} />}>
              <Pencil className="size-4" />
              Edit product
            </DropdownMenuItem>
          )}
          {canPrice && (
            <DropdownMenuItem render={<Link href={`/admin/pricing/${slug}`} />}>
              <IndianRupee className="size-4" />
              Edit pricing
            </DropdownMenuItem>
          )}
          {canCreate && (
            <DropdownMenuItem
              onClick={() =>
                void run(async () => {
                  const result = await duplicateProductAction({ id })
                  if (result.ok && result.data) router.push(`/admin/products/${result.data.id}`)
                  return result
                }, "Duplicated.")
              }
            >
              <Copy className="size-4" />
              Duplicate
            </DropdownMenuItem>
          )}

          {canPublish && (
            <>
              <DropdownMenuSeparator />
              {status !== "published" ? (
                <DropdownMenuItem onClick={() => changeStatus("published")}>
                  <Upload className="size-4" />
                  Publish
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={() => changeStatus("draft")}>
                  <Undo2 className="size-4" />
                  Unpublish
                </DropdownMenuItem>
              )}
              {status === "archived" ? (
                <DropdownMenuItem onClick={() => changeStatus("draft")}>
                  <Undo2 className="size-4" />
                  Restore from archive
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={() => setConfirm("archive")}>
                  <Archive className="size-4" />
                  Archive
                </DropdownMenuItem>
              )}
            </>
          )}

          {canDelete && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => setConfirm("delete")}>
                <Trash2 className="size-4" />
                Delete permanently
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={confirm === "archive"}
        onOpenChange={(open) => setConfirm(open ? "archive" : null)}
        title={`Archive “${title}”?`}
        description="It comes off the website and out of the catalogue straight away. Past orders keep showing it exactly as it was, and you can restore it at any time."
        confirmLabel="Archive product"
        tone="primary"
        pending={working}
        onConfirm={() => changeStatus("archived")}
      />

      <ConfirmDialog
        open={confirm === "delete"}
        onOpenChange={(open) => setConfirm(open ? "delete" : null)}
        title={`Delete “${title}” permanently?`}
        description="This removes the product and its gallery for good. If any order references it the deletion is refused — archive it instead."
        confirmLabel="Delete permanently"
        requireText={title}
        pending={working}
        onConfirm={() =>
          void run(async () => {
            const result = await deleteProductAction({ id })
            if (result.ok) router.push("/admin/products")
            return result
          }, "Product deleted.")
        }
      />
    </>
  )
}
