import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ExternalLink } from "lucide-react"
import { EMPTY_CONFIGURATION } from "@/lib/pricing/configuration"
import { ProductEditor } from "@/components/admin/products/product-editor"
import { ProductActions } from "@/components/admin/products/product-actions"
import { AccessDenied, Badge, PageHeader, StatusBadge } from "@/components/admin/ui/primitives"
import { Button } from "@/components/ui/button"
import { formatDateTime } from "@/lib/admin/format"
import type { MediaSummary } from "@/lib/admin/validation/media"
import { formatRupees, productPriceDisplay } from "@/lib/pricing/format"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { getMediaSummaries } from "@/lib/server/services/media-service"
import { getProduct, listProductOptions } from "@/lib/server/services/product-service"
import { getProductPricing } from "@/lib/server/services/product-pricing-service"

export const instant = false

export const metadata: Metadata = { title: "Edit product" }

export default async function EditProductPage({ params }: PageProps<"/admin/products/[id]">) {
  const admin = await requireAdminPage()
  if (!can(admin, "products.view")) return <AccessDenied what="products" />

  const { id } = await params
  const product = await getProduct(id)
  if (!product) notFound()

  const [productOptions, pricingRecord] = await Promise.all([
    listProductOptions(),
    getProductPricing(product.input.slug),
  ])

  // Every image the form starts with, resolved once so the picker, the gallery
  // and the preview all paint real artwork immediately.
  const refs = [product.input.primaryImage, product.input.seoImage, ...product.input.gallery.map((item) => item.mediaRef)]
  const summaries = await getMediaSummaries(refs.filter((ref): ref is string => Boolean(ref)))
  const initialMedia: Record<string, MediaSummary> = Object.fromEntries(summaries)

  return (
    <>
      <PageHeader
        title={product.input.title}
        description={`/products/${product.input.slug}`}
        breadcrumbs={[
          { label: "Dashboard", href: "/admin" },
          { label: "Products", href: "/admin/products" },
          { label: product.input.title },
        ]}
        meta={
          <>
            <StatusBadge status={product.input.status} />
            {product.input.featured && <Badge tone="amber">Featured</Badge>}
            {product.hasOrders && <Badge tone="blue">Has order history</Badge>}
            <span className="text-[12px] text-muted-foreground">Updated {formatDateTime(product.updatedAt)}</span>
          </>
        }
        actions={
          <>
            <Button variant="outline" className="rounded-lg" render={<Link href={`/products/${product.input.slug}`} target="_blank" rel="noreferrer" />}>
              <ExternalLink className="size-4" /> View on website
            </Button>
            <ProductActions
              id={product.id}
              slug={product.input.slug}
              title={product.input.title}
              status={product.input.status}
              permissions={{
                canEdit: can(admin, "products.edit"),
                canCreate: can(admin, "products.create"),
                canPublish: can(admin, "products.publish"),
                canDelete: can(admin, "products.delete"),
                canPrice: can(admin, "pricing.view"),
              }}
            />
          </>
        }
      />

      <ProductEditor
        mode="edit"
        productId={product.id}
        initial={product.input}
        initialMedia={initialMedia}
        productOptions={productOptions}
        pricing={{
          summary: priceSummary(pricingRecord),
          href: can(admin, "pricing.view") ? `/admin/pricing/${product.input.slug}` : null,
          canEdit: can(admin, "pricing.edit"),
        }}
        canPublish={can(admin, "products.publish")}
        provenance={product.provenance}
      />
    </>
  )
}

/**
 * One line describing the published price, using the same display rules the
 * public site applies — so the figure here is the figure a visitor sees, not a
 * raw column value.
 */
function priceSummary(record: Awaited<ReturnType<typeof getProductPricing>>): string {
  if (!record) return "No pricing record yet"
  const pricing = record.pricing
  const display = productPriceDisplay({
    slug: pricing.productSlug,
    mode: pricing.pricingMode,
    amount: pricing.priceAmount,
    currency: "INR",
    label: pricing.priceLabel,
    billingPeriod: pricing.billingPeriod,
    taxDisplayText: pricing.taxDisplayText,
    taxRatePercent: pricing.taxRatePercent,
    taxInclusive: pricing.taxInclusive,
    variants: pricing.variants,
    subscription: pricing.subscription,
    // The admin summary line only needs the headline figure, never the grid.
    configuration: EMPTY_CONFIGURATION,
    showPrice: pricing.showPrice,
    validUntil: pricing.validUntil,
  })
  if (!display.hasAmount) return display.callToAction ?? "Request a quote"
  const prefix = display.prefix ? `${display.prefix} ` : ""
  const period = display.period ? ` ${display.period}` : ""
  return `${prefix}${formatRupees(display.amountInBase ?? 0)}${period}`
}
