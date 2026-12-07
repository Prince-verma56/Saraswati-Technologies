import type { Metadata } from "next"
import { ProductEditor } from "@/components/admin/products/product-editor"
import { AccessDenied, PageHeader } from "@/components/admin/ui/primitives"
import { DEFAULT_PRODUCT_INPUT } from "@/lib/admin/validation/product"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { listProductOptions } from "@/lib/server/services/product-service"

export const instant = false

export const metadata: Metadata = { title: "Add product" }

export default async function NewProductPage() {
  const admin = await requireAdminPage()
  if (!can(admin, "products.create")) return <AccessDenied what="new products" />

  const productOptions = await listProductOptions()

  return (
    <>
      <PageHeader
        title="Add product"
        description="Create the catalogue entry first. Once it exists you can set its price, which has its own editor."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Products", href: "/admin/products" }, { label: "Add product" }]}
      />
      <ProductEditor
        mode="create"
        initial={DEFAULT_PRODUCT_INPUT}
        initialMedia={{}}
        productOptions={productOptions}
        pricing={{
          // A price cannot be attached before the product has a slug to key on.
          summary: "Set once the product is created",
          href: null,
          canEdit: false,
        }}
        canPublish={can(admin, "products.publish")}
        provenance=""
      />
    </>
  )
}
