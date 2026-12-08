import * as React from "react"
import Image from "next/image"
import { CatalogueProduct } from "@/data/catalogue/products-data"
import { LEARNING_HUB_OVERVIEW, isLearningProduct } from "@/data/catalogue/learning-products"
import { Container } from "@/components/layout/container"
import { ProductImage } from "@/components/media/product-image"
import { ProductPurchasePanel } from "./product-purchase-panel"
import { ProductSpecs } from "./product-specs"
import { ProductFaq } from "./product-faq"
import { ProductRelated } from "./product-related"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Award, CheckCircle2, GraduationCap, Languages, ShieldCheck, Server, Sparkles } from "lucide-react"

interface ProductDetailViewProps {
  product: CatalogueProduct
  relatedProducts: CatalogueProduct[]
}

/**
 * Chips under the artwork. They restate what the product actually is, so a
 * learning subscription must not borrow the hosting chips: it has no kernel,
 * no SSL session and no NOC watching it.
 */
function mediaChips(product: CatalogueProduct) {
  if (isLearningProduct(product.slug)) {
    return [
      { icon: GraduationCap, label: "Expert-led live sessions" },
      { icon: Award, label: "4 certification attempts a year" },
      { icon: Languages, label: "9 languages" },
    ]
  }
  return [
    { icon: CheckCircle2, label: "Pre-configured SAP kernel" },
    { icon: ShieldCheck, label: "SSL remote access" },
    { icon: Server, label: "24x7 NOC telemetry" },
  ]
}

export function ProductDetailView({
  product,
  relatedProducts,
}: ProductDetailViewProps) {
  const learning = isLearningProduct(product.slug)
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
          {/* Left column: header, media stage, specification sheet, FAQ */}
          <div className="space-y-6 lg:col-span-7 xl:col-span-8 sm:space-y-8">
            {/* Header: brand mark + facets, title, one-line summary */}
            <div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <Image src="/images/partners/sap.svg" alt="SAP" width={92} height={45} unoptimized className="h-5 w-auto" />
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                  {product.category}
                  <span className="mx-1.5 text-primary/40">·</span>
                  {product.deployment}
                </span>
                {product.featured && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#eef4ff] px-2.5 py-1 text-[10.5px] font-semibold text-deep-blue ring-1 ring-primary/15">
                    <Sparkles className="size-3 text-primary" /> Featured
                  </span>
                )}
              </div>

              <h1 data-motion="textLineReveal" className="mt-3 text-[clamp(2rem,1.5rem+1.8vw,3rem)] font-bold leading-[1.05] tracking-[-0.035em] text-ink">
                {product.title}
              </h1>

              <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-body sm:text-base">
                {learning ? LEARNING_HUB_OVERVIEW : product.shortDescription}
              </p>
            </div>

            {/* Media stage: icy gradient (homepage palette) with floating highlights */}
            <div
              data-motion="mediaReveal"
              className="relative isolate overflow-hidden rounded-[1.75rem] border border-[#dfe7f6] bg-[radial-gradient(70%_80%_at_50%_30%,#ffffff_0%,#eef4ff_55%,#e2ecff_100%)]"
            >
              <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[14%] -z-10 aspect-square w-[46%] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(23,107,255,0.14),transparent)]" />
              <div className="flex aspect-[4/3] items-center justify-center px-8 pb-16 pt-6 sm:aspect-[2/1] sm:pb-14">
                <div id="product-hero-image" className="relative h-full w-full max-w-[22rem]">
                  <ProductImage
                    slug={product.slug}
                    src={product.image || product.visualUrl}
                    title={product.title}
                    category={product.category}
                    containerClassName="absolute inset-0 h-full w-full"
                    className="drop-shadow-[0_28px_28px_rgba(16,43,117,0.22)]"
                    sizes="(max-width: 640px) 80vw, 352px"
                  />
                </div>
              </div>
              <ul className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-center gap-2 sm:inset-x-5 sm:bottom-5">
                {mediaChips(product).map(({ icon: Icon, label }) => (
                  <li
                    key={label}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/90 bg-white/75 px-3 py-1.5 text-[11.5px] font-semibold text-ink shadow-[0_8px_20px_-14px_rgba(16,43,117,0.5)] backdrop-blur-md"
                  >
                    <Icon className="size-3.5 text-primary" aria-hidden="true" />
                    {label}
                  </li>
                ))}
              </ul>
            </div>

            {/* Technical Specifications */}
            <ProductSpecs product={product} />

          </div>

          {/* Right Column (4-5 cols): Sticky Purchase / Scoping Panel */}
          <div data-motion="softReveal" className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24">
            <ProductPurchasePanel product={product} />
          </div>
        </div>

        {/* FAQ sits outside the sticky grid: opening an answer changes only this block,
            never the purchase panel's sticky container. */}
        <div className="mt-12 grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7 xl:col-span-8">
            <ProductFaq slug={product.slug} />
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
