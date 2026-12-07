import Image from "next/image"
import Link from "next/link"
import { ImageIcon, Star } from "lucide-react"
import { ProductActions, type ProductActionPermissions } from "./product-actions"
import { Td, Th, Tr } from "@/components/admin/ui/data-table"
import { Badge, StatusBadge } from "@/components/admin/ui/primitives"
import { formatDate } from "@/lib/admin/format"
import { FULFILMENT_STATUS_LABELS, PRODUCT_BADGE_LABELS } from "@/lib/admin/validation/product"
import { formatRupees } from "@/lib/pricing/format"
import type { ProductListItem, ResolvedProductImage } from "@/lib/server/services/product-service"

/** Dense view of the same data, for comparing many products at once. */
export function ProductTable({
  items,
  images,
  ...permissions
}: {
  items: ProductListItem[]
  images: Record<string, ResolvedProductImage>
} & ProductActionPermissions) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
        <thead>
          <tr>
            <Th>Product</Th>
            <Th>Family</Th>
            <Th>SKU</Th>
            <Th>Price</Th>
            <Th>Availability</Th>
            <Th>Status</Th>
            <Th>Updated</Th>
            <Th align="right">
              <span className="sr-only">Actions</span>
            </Th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const image = item.primaryImage ? images[item.primaryImage] : undefined
            return (
              <Tr key={item.id}>
                <Td>
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="relative size-11 shrink-0 overflow-hidden rounded-lg border border-[#e3e8f2] bg-[#f4f6fb]">
                      {image ? (
                        <Image src={image.url} alt="" fill unoptimized={image.unoptimized} sizes="44px" className="object-cover" />
                      ) : (
                        <span className="absolute inset-0 flex items-center justify-center text-[#b4bfd4]">
                          <ImageIcon aria-hidden="true" className="size-4" />
                        </span>
                      )}
                    </span>
                    <span className="min-w-0">
                      <Link
                        href={permissions.canEdit ? `/admin/products/${item.id}` : `/products/${item.slug}`}
                        className="flex items-center gap-1.5 font-semibold text-ink transition-colors hover:text-primary"
                      >
                        <span className="truncate">{item.title}</span>
                        {item.featured && <Star aria-label="Featured" className="size-3.5 shrink-0 fill-[#e59b0c] text-[#e59b0c]" />}
                      </Link>
                      <span className="block truncate font-mono text-[11.5px] text-muted-foreground">/products/{item.slug}</span>
                    </span>
                  </div>
                </Td>
                <Td>
                  <span className="block">{item.category}</span>
                  <span className="block text-[11.5px] text-muted-foreground">{item.deployment}</span>
                </Td>
                <Td>{item.sku ? <span className="font-mono text-[12px]">{item.sku}</span> : <span className="text-muted-foreground">—</span>}</Td>
                <Td>
                  {item.priceAmount === null ? (
                    <span className="text-muted-foreground">On quote</span>
                  ) : (
                    <span className="font-semibold tabular-nums text-ink">
                      {item.pricingMode === "from" ? "From " : ""}
                      {formatRupees(item.priceAmount)}
                      {item.billingPeriod && <span className="ml-1 font-normal text-muted-foreground">{item.billingPeriod}</span>}
                    </span>
                  )}
                </Td>
                <Td>{FULFILMENT_STATUS_LABELS[item.fulfilmentStatus]}</Td>
                <Td>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={item.status} />
                    {item.badge !== "none" && <Badge tone="violet" dot={false}>{PRODUCT_BADGE_LABELS[item.badge]}</Badge>}
                  </div>
                </Td>
                <Td>{formatDate(item.updatedAt)}</Td>
                <Td align="right">
                  <ProductActions id={item.id} slug={item.slug} title={item.title} status={item.status} permissions={permissions} />
                </Td>
              </Tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
