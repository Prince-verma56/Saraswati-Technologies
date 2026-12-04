import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { IndianRupee, Settings2 } from "lucide-react"
import { DataTable, MobileRow, Pagination, Td, Th, Tr } from "@/components/admin/ui/data-table"
import { ListToolbar } from "@/components/admin/ui/list-toolbar"
import { AccessDenied, Badge, EmptyState, PageHeader } from "@/components/admin/ui/primitives"
import { Button } from "@/components/ui/button"
import { parsePaging } from "@/lib/admin/format"
import type { ProductPricingData } from "@/lib/admin/validation/pricing"
import { formatRupees, productPriceDisplay } from "@/lib/pricing/format"
import { PRICING_MODE_LABELS } from "@/lib/pricing/types"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { listProductPricing } from "@/lib/server/services/product-pricing-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Product Pricing" }

export default async function PricingPage({ searchParams }: PageProps<"/admin/pricing">) {
  const admin = await requireAdminPage()
  if (!can(admin, "pricing.view")) return <AccessDenied what="product pricing" />
  const params = await searchParams
  const { page, pageSize, q } = parsePaging(params)
  const mode = typeof params.mode === "string" ? params.mode : undefined

  const all = await listProductPricing()
  const term = q?.toLowerCase().trim()
  const filtered = all.filter((item) => {
    if (mode && item.pricing.pricingMode !== mode) return false
    if (!term) return true
    return item.title.toLowerCase().includes(term) || item.slug.includes(term) || item.category.toLowerCase().includes(term)
  })
  const items = filtered.slice((page - 1) * pageSize, page * pageSize)
  const priced = all.filter((item) => productPriceDisplay(toPublic(item.pricing)).hasAmount).length

  return (
    <>
      <PageHeader
        title="Product Pricing"
        description={`Commercial information for the ${all.length} catalogue products. ${priced} publish an amount; the rest show “Request a quote” until the business verifies one.`}
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Product Pricing" }]}
        actions={
          <Button variant="outline" className="rounded-lg" render={<Link href="/admin/pricing/settings" />}>
            <Settings2 className="size-4" /> Pricing &amp; tax settings
          </Button>
        }
      />

      <DataTable
        toolbar={
          <Suspense>
            <ListToolbar
              searchPlaceholder="Search product, slug or family"
              filters={[
                {
                  name: "mode",
                  label: "Pricing mode",
                  options: Object.entries(PRICING_MODE_LABELS).map(([value, label]) => ({ value, label })),
                },
              ]}
            />
          </Suspense>
        }
        footer={<Pagination page={page} pageSize={pageSize} total={filtered.length} pathname="/admin/pricing" params={params} />}
        empty={
          items.length === 0 ? (
            <EmptyState icon={<IndianRupee className="size-5" />} title="No products match these filters" description="Try a different search or clear the filters." />
          ) : null
        }
        mobile={items.map((item) => {
          const display = productPriceDisplay(toPublic(item.pricing))
          return (
            <MobileRow
              key={item.slug}
              href={`/admin/pricing/${item.slug}`}
              title={item.title}
              subtitle={`/products/${item.slug}`}
              meta={`${item.category} · ${display.hasAmount ? `${display.prefix ? `${display.prefix} ` : ""}${formatRupees(display.amountInBase ?? 0)}` : display.callToAction}`}
              badge={<Badge tone={item.stored ? "green" : "amber"}>{item.stored ? "Saved" : "Built-in"}</Badge>}
            />
          )
        })}
      >
        <thead>
          <tr>
            <Th>Product</Th>
            <Th>Family</Th>
            <Th>Mode</Th>
            <Th>Public price</Th>
            <Th>Source</Th>
            <Th align="right">
              <span className="sr-only">Actions</span>
            </Th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const display = productPriceDisplay(toPublic(item.pricing))
            return (
              <Tr key={item.slug}>
                <Td>
                  <Link href={`/admin/pricing/${item.slug}`} className="font-semibold text-ink hover:text-primary">
                    {item.title}
                  </Link>
                  <p className="font-mono text-[11.5px] text-muted-foreground">/products/{item.slug}</p>
                </Td>
                <Td>{item.category}</Td>
                <Td>{PRICING_MODE_LABELS[item.pricing.pricingMode]}</Td>
                <Td>
                  {display.hasAmount ? (
                    <span className="font-semibold tabular-nums text-ink">
                      {display.prefix ? `${display.prefix} ` : ""}
                      {formatRupees(display.amountInBase ?? 0)}
                      {display.period ? <span className="ml-1 font-normal text-muted-foreground">{display.period}</span> : null}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">{display.callToAction}</span>
                  )}
                </Td>
                <Td>
                  <Badge tone={item.stored ? "green" : "amber"} dot={false}>
                    {item.stored ? "Database" : "Built-in"}
                  </Badge>
                </Td>
                <Td align="right">
                  <Button variant="outline" size="sm" className="rounded-md" render={<Link href={`/admin/pricing/${item.slug}`} />}>
                    {can(admin, "pricing.edit") ? "Edit" : "Open"}
                  </Button>
                </Td>
              </Tr>
            )
          })}
        </tbody>
      </DataTable>
    </>
  )
}

/** The admin row shape carries the internal note; the display helper must not see it. */
function toPublic(pricing: ProductPricingData) {
  return {
    slug: pricing.productSlug,
    mode: pricing.pricingMode,
    amount: pricing.priceAmount,
    currency: "INR" as const,
    label: pricing.priceLabel,
    billingPeriod: pricing.billingPeriod,
    taxDisplayText: pricing.taxDisplayText,
    taxRatePercent: pricing.taxRatePercent,
    taxInclusive: pricing.taxInclusive,
    variants: pricing.variants,
    showPrice: pricing.showPrice,
    validUntil: pricing.validUntil,
  }
}
