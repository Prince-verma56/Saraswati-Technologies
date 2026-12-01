import * as React from "react"
import { CatalogueProduct } from "@/data/catalogue/products-data"
import { Container } from "@/components/layout/container"
import { ProductImage } from "@/components/media/product-image"
import { ProductPurchasePanel } from "./product-purchase-panel"
import { ProductSpecs } from "./product-specs"
import { ProductFaq } from "./product-faq"
import { ProductRelated } from "./product-related"
import { Badge } from "@/components/ui/badge"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { CheckCircle2, ShieldCheck, Server, Sparkles } from "lucide-react"

interface ProductDetailViewProps {
  product: CatalogueProduct
  relatedProducts: CatalogueProduct[]
}

export function ProductDetailView({
  product,
  relatedProducts,
}: ProductDetailViewProps) {
  return (
    <div className="w-full pb-20 pt-6">
      <Container>
        {/* Breadcrumb Navigation */}
        <div className="mb-6">
          <Breadcrumb>
            <BreadcrumbList className="text-xs">
              <BreadcrumbItem>
                <BreadcrumbLink href="/">Home</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href="/products">Products</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink
                  href={`/products?category=${encodeURIComponent(product.category)}`}
                >
                  {product.category}
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage className="font-semibold text-ink line-clamp-1 max-w-[200px] sm:max-w-none">
                  {product.title}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>

        {/* Main Grid: Details + Purchase Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column (8 cols): Media, Overview, Specs, FAQ */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-8">
            {/* Header / Title Row */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-extrabold tracking-tight">
                  SAP Platform
                </span>
                <Badge variant="outline" className="text-xs">
                  {product.deployment} Deployment
                </Badge>
                <Badge variant="secondary" className="text-xs">
                  {product.category}
                </Badge>
                {product.featured && (
                  <Badge className="bg-amber-500 text-white text-[11px] font-semibold gap-1">
                    <Sparkles className="size-3" /> Featured Architecture
                  </Badge>
                )}
              </div>

              <h1 data-motion="textLineReveal" className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-ink tracking-tight">
                {product.title}
              </h1>

              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
                {product.shortDescription}
              </p>
            </div>

            {/* Media Presentation (16:10 Slot) */}
            <div data-motion="mediaReveal" className="rounded-3xl border border-border/80 bg-white p-6 sm:p-8 shadow-xs flex flex-col items-center justify-center min-h-[260px] sm:min-h-[320px]">
              <div
                id="product-hero-image"
                className="w-full max-w-md aspect-[16/10] flex items-center justify-center"
              >
                <ProductImage
                  slug={product.slug}
                  src={product.image || product.visualUrl}
                  title={product.title}
                  category={product.category}
                  containerClassName="w-full h-full"
                  sizes="(max-width: 640px) calc(100vw - 96px), (max-width: 1024px) 448px, (max-width: 1280px) 50vw, 448px"
                />
              </div>
              <div className="mt-4 pt-4 border-t border-border/50 w-full flex flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="size-3.5 text-emerald-600" />
                  Pre-configured SAP Kernel
                </span>
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="size-3.5 text-primary" />
                  SSL Remote Access Gateway
                </span>
                <span className="flex items-center gap-1.5">
                  <Server className="size-3.5 text-primary" />
                  24x7 NOC Telemetry
                </span>
              </div>
            </div>

            {/* Technical Specifications */}
            <ProductSpecs product={product} />

            {/* Frequently Asked Questions */}
            <ProductFaq />
          </div>

          {/* Right Column (4-5 cols): Sticky Purchase / Scoping Panel */}
          <div data-motion="softReveal" className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24">
            <ProductPurchasePanel product={product} />
          </div>
        </div>

        {/* Related Products */}
        <div className="mt-14">
          <ProductRelated products={relatedProducts} />
        </div>
      </Container>
    </div>
  )
}
