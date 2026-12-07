"use server"

import { z } from "zod"
import {
  productIdSchema,
  productInputSchema,
  productReorderSchema,
  productStatusChangeSchema,
} from "@/lib/admin/validation/product"
import { adminAction, can } from "@/lib/server/auth/guards"
import {
  createProduct,
  deleteProduct,
  duplicateProduct,
  reorderProducts,
  setProductStatus,
  updateProduct,
} from "@/lib/server/services/product-service"

/**
 * Product Server Actions.
 *
 * Every one goes through `adminAction`, which authenticates, re-checks the
 * permission on the server and validates the payload before the handler runs.
 * The UI hides controls an administrator cannot use, but that is cosmetic —
 * the check here is the one that counts.
 */

const saveSchema = z.object({ id: z.uuid(), data: productInputSchema })

export async function createProductAction(input: unknown) {
  return adminAction<typeof productInputSchema, { id: string }>(
    { permission: "products.create", schema: productInputSchema, input },
    async ({ admin, data }) => {
      // Creating a product already published is a publish, so it needs both.
      if (data.status === "published" && !can(admin, "products.publish")) {
        return { ok: false, error: "You can create drafts, but not publish them. Save it as a draft instead." }
      }
      const id = await createProduct(admin, data)
      return {
        ok: true,
        message: data.status === "published" ? "Product created and published." : "Draft product created.",
        data: { id },
      }
    }
  )
}

export async function updateProductAction(input: unknown) {
  return adminAction({ permission: "products.edit", schema: saveSchema, input }, async ({ admin, data }) => {
    if (data.data.status === "published" && !can(admin, "products.publish")) {
      return { ok: false, error: "You do not have permission to publish products." }
    }
    await updateProduct(admin, data.id, data.data)
    return { ok: true, message: "Product saved." }
  })
}

/** Publish, unpublish (back to draft) and archive from the list or the editor. */
export async function setProductStatusAction(input: unknown) {
  return adminAction({ permission: "products.publish", schema: productStatusChangeSchema, input }, async ({ admin, data }) => {
    await setProductStatus(admin, data.id, data.status)
    const message =
      data.status === "published"
        ? "Published — the product is live on the website."
        : data.status === "archived"
          ? "Archived. It is off the website but stays readable on past orders."
          : "Moved back to draft. It is no longer on the website."
    return { ok: true, message }
  })
}

export async function duplicateProductAction(input: unknown) {
  return adminAction<typeof productIdSchema, { id: string }>(
    { permission: "products.create", schema: productIdSchema, input },
    async ({ admin, data }) => {
      const id = await duplicateProduct(admin, data.id)
      return { ok: true, message: "Duplicated as a draft. Give it its own name and address.", data: { id } }
    }
  )
}

export async function deleteProductAction(input: unknown) {
  return adminAction({ permission: "products.delete", schema: productIdSchema, input }, async ({ admin, data }) => {
    await deleteProduct(admin, data.id)
    return { ok: true, message: "Product deleted." }
  })
}

export async function reorderProductsAction(input: unknown) {
  return adminAction({ permission: "products.edit", schema: productReorderSchema, input }, async ({ admin, data }) => {
    await reorderProducts(admin, data.order)
    return { ok: true, message: "Catalogue order saved." }
  })
}
