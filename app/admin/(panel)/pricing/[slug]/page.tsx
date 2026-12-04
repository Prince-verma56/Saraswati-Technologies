import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ProductPricingEditor } from "@/components/admin/pricing/product-pricing-editor"
import { AccessDenied, Badge, PageHeader } from "@/components/admin/ui/primitives"
import { getProductBySlug } from "@/data/catalogue/products-repository"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { getProductPricing } from "@/lib/server/services/product-pricing-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Edit price" }

export default async function ProductPricingPage({ params }: PageProps<"/admin/pricing/[slug]">) {
  const admin = await requireAdminPage()
  if (!can(admin, "pricing.view")) return <AccessDenied what="product pricing" />
  const { slug } = await params
  const product = getProductBySlug(slug)
  const record = await getProductPricing(slug)
  if (!product || !record) notFound()

  return (
    <>
      <PageHeader
        title={product.title}
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Product Pricing", href: "/admin/pricing" }, { label: product.title }]}
        meta={
          <>
            <Badge tone={record.stored ? "green" : "amber"}>{record.stored ? "Saved in the database" : "Built-in verified figure"}</Badge>
            <span className="font-mono text-xs text-muted-foreground">/products/{product.slug}</span>
          </>
        }
      />
      <ProductPricingEditor
        key={record.updatedAt ?? "builtin"}
        product={{ slug: product.slug, title: product.title, category: product.category, deployment: product.deployment }}
        initial={record.pricing}
        stored={record.stored}
        updatedAt={record.updatedAt}
        canEdit={can(admin, "pricing.edit")}
      />
    </>
  )
}
