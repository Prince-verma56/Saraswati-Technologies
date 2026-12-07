import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { Package, Plus, Settings2 } from "lucide-react"
import { ProductGrid } from "@/components/admin/products/product-grid"
import { ProductTable } from "@/components/admin/products/product-table"
import { ViewToggle } from "@/components/admin/products/view-toggle"
import { Pagination } from "@/components/admin/ui/data-table"
import { ListToolbar } from "@/components/admin/ui/list-toolbar"
import { AccessDenied, Badge, EmptyState, PageHeader, surface } from "@/components/admin/ui/primitives"
import { Button } from "@/components/ui/button"
import { parsePaging } from "@/lib/admin/format"
import {
  FULFILMENT_STATUS_LABELS,
  FULFILMENT_STATUSES,
  PRODUCT_CATEGORIES,
  PRODUCT_DEPLOYMENTS,
  PRODUCT_SORT_LABELS,
  PRODUCT_SORTS,
  PRODUCT_STATUS_LABELS,
  PRODUCT_STATUSES,
  type FulfilmentStatus,
  type ProductSort,
  type ProductStatus,
} from "@/lib/admin/validation/product"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { listProducts, resolveProductImages } from "@/lib/server/services/product-service"
import { cn } from "@/lib/utils"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Products" }

function pick<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : undefined
}

export default async function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  const admin = await requireAdminPage()
  if (!can(admin, "products.view")) return <AccessDenied what="products" />

  const params = await searchParams
  const { page, pageSize, q, one } = parsePaging(params)
  const view = one("view") === "table" ? "table" : "grid"

  const filters = {
    q,
    category: pick(one("category"), PRODUCT_CATEGORIES),
    deployment: pick(one("deployment"), PRODUCT_DEPLOYMENTS),
    status: pick<ProductStatus>(one("status"), PRODUCT_STATUSES),
    fulfilment: pick<FulfilmentStatus>(one("fulfilment"), FULFILMENT_STATUSES),
    featured: one("featured") === "1" ? true : undefined,
    sort: pick<ProductSort>(one("sort"), PRODUCT_SORTS),
  }

  /** True when anything is narrowing the list, so empty means "no match". */
  const filtered = Boolean(q || filters.category || filters.deployment || filters.status || filters.fulfilment || filters.featured)
  /** Changes whenever the result set should fade rather than swap in place. */
  const resultKey = `${view}:${JSON.stringify(filters)}:${page}:${pageSize}`

  const { items, total, counts } = await listProducts(filters, page, pageSize)
  // One lookup for the whole page: every card and row shows the real artwork.
  const images = await resolveProductImages(items.map((item) => item.primaryImage))

  const canEdit = can(admin, "products.edit")
  const canCreate = can(admin, "products.create")
  const canPublish = can(admin, "products.publish")
  const canDelete = can(admin, "products.delete")
  const canPrice = can(admin, "pricing.view")

  return (
    <>
      <PageHeader
        title="Products"
        description="The catalogue shown on the website. Identity, imagery and placement are edited here; each product's price keeps its own editor."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Products" }]}
        meta={
          <>
            <Badge tone="green">{counts.published} published</Badge>
            <Badge tone="neutral">{counts.draft} draft</Badge>
            {counts.archived > 0 && <Badge tone="amber">{counts.archived} archived</Badge>}
            <Badge tone="blue">{counts.featured} featured</Badge>
          </>
        }
        actions={
          <>
            {canPrice && (
              <Button variant="outline" className="rounded-lg" render={<Link href="/admin/pricing/settings" />}>
                <Settings2 className="size-4" /> Pricing &amp; tax settings
              </Button>
            )}
            {canCreate && (
              <Button className="rounded-lg" render={<Link href="/admin/products/new" />}>
                <Plus className="size-4" /> Add product
              </Button>
            )}
          </>
        }
      />

      <div className={cn(surface, "overflow-hidden")}>
        <div className="flex flex-col gap-2.5 border-b border-[#edf1f7] px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <Suspense>
            <ListToolbar
              searchPlaceholder="Search name, address or SKU"
              filters={[
                { name: "category", label: "Family", options: PRODUCT_CATEGORIES.map((value) => ({ value, label: value })) },
                { name: "deployment", label: "Deployment", options: PRODUCT_DEPLOYMENTS.map((value) => ({ value, label: value })) },
                {
                  name: "status",
                  label: "Status",
                  options: PRODUCT_STATUSES.map((value) => ({ value, label: PRODUCT_STATUS_LABELS[value] })),
                },
                {
                  name: "fulfilment",
                  label: "Availability",
                  options: FULFILMENT_STATUSES.map((value) => ({ value, label: FULFILMENT_STATUS_LABELS[value] })),
                },
                { name: "featured", label: "Featured", options: [{ value: "1", label: "Featured only" }], allLabel: "All products" },
                { name: "sort", label: "Sort", options: PRODUCT_SORTS.map((value) => ({ value, label: PRODUCT_SORT_LABELS[value] })), allLabel: "Recently updated" },
              ]}
            />
          </Suspense>
          <Suspense>
            <ViewToggle view={view} />
          </Suspense>
        </div>

        {filtered && items.length > 0 && (
          <p aria-live="polite" className="border-b border-[#edf1f7] px-4 py-2 text-[12.5px] text-muted-foreground">
            <span className="font-semibold text-ink">{total.toLocaleString("en-IN")}</span> of {counts.all + counts.archived} products match
            {q ? <> “<span className="font-medium text-ink">{q}</span>”</> : null}
            <Link href="/admin/products" className="ml-2 font-semibold text-primary hover:underline">
              Clear filters
            </Link>
          </p>
        )}

        {items.length === 0 ? (
          <EmptyState
            icon={<Package className="size-5" />}
            title={filtered ? "No products found" : "No products yet"}
            description={
              filtered
                ? "Nothing matches the current search and filters. Clear them to see the whole catalogue."
                : "Add the first product, or run the database seed to bring in the verified catalogue."
            }
            action={
              filtered ? (
                <Button variant="outline" className="rounded-lg" render={<Link href="/admin/products" />}>
                  Clear filters
                </Button>
              ) : canCreate ? (
                <Button className="rounded-lg" render={<Link href="/admin/products/new" />}>
                  <Plus className="size-4" /> Add product
                </Button>
              ) : null
            }
          />
        ) : (
          // Keyed on the query so a filter change fades the new results in
          // rather than swapping them abruptly. Opacity only: no layout moves.
          <div key={resultKey} className="animate-in fade-in duration-200 motion-reduce:animate-none">
            {view === "grid" ? (
              <ProductGrid
                items={items}
                images={images}
                canEdit={canEdit}
                canCreate={canCreate}
                canPublish={canPublish}
                canDelete={canDelete}
                canPrice={canPrice}
              />
            ) : (
              <ProductTable
                items={items}
                images={images}
                canEdit={canEdit}
                canCreate={canCreate}
                canPublish={canPublish}
                canDelete={canDelete}
                canPrice={canPrice}
              />
            )}
          </div>
        )}

        <div className="border-t border-[#edf1f7] px-4 py-3">
          <Pagination page={page} pageSize={pageSize} total={total} pathname="/admin/products" params={params} />
        </div>
      </div>
    </>
  )
}
