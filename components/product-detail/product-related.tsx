import * as React from "react"
import Link from "next/link"
import { CatalogueProduct } from "@/data/catalogue/products-data"
import { ProductImage } from "@/components/media/product-image"
import { Button } from "@/components/ui/button"
import { ArrowRight, Layers } from "lucide-react"

interface ProductRelatedProps {
  products: CatalogueProduct[]
}

export function ProductRelated({ products }: ProductRelatedProps) {
  if (!products || products.length === 0) return null

  return (
    <div className="space-y-5 pt-8 border-t border-border/80">
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Layers className="size-4 text-primary" />
            <h3 className="text-lg font-bold text-ink tracking-tight">
              Related SAP Environments
            </h3>
          </div>
          <p className="text-xs text-muted-foreground">
            Complementary platforms within the same solution family and architecture tier.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="text-xs font-semibold"
          render={<Link href="/products" />}
        >
          View Full Catalogue
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {products.map((item) => (
          <Link
            key={item.id}
            href={`/products/${item.slug}`}
            className="group flex flex-col justify-between p-4 rounded-2xl bg-white border border-border/80 shadow-2xs hover:shadow-card hover:border-primary/40 transition-all"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="px-2 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-extrabold tracking-tight">
                  SAP
                </span>
                <span className="text-[10px] font-medium text-muted-foreground bg-surface-soft px-2 py-0.5 rounded-full">
                  {item.deployment}
                </span>
              </div>

              <div className="relative w-full h-20 flex items-center justify-center mb-3">
                <ProductImage
                  slug={item.slug}
                  src={item.image || item.visualUrl}
                  title={item.title}
                  category={item.category}
                />
              </div>

              <h4 className="text-xs font-bold text-ink group-hover:text-deep-blue transition-colors line-clamp-1">
                {item.title}
              </h4>
              <p className="text-[11px] text-muted-foreground line-clamp-2 mt-1 leading-snug">
                {item.shortDescription}
              </p>
            </div>

            <div className="pt-3 mt-3 border-t border-border/50 flex items-center justify-between text-xs text-primary font-semibold group-hover:translate-x-0.5 transition-transform">
              <span>Explore Spec</span>
              <ArrowRight className="size-3.5" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
