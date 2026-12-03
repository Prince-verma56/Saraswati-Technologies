import { Suspense } from "react"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { ALL_CATALOGUE_PRODUCTS, CatalogueProduct } from "@/data/catalogue/products-data"
import {
  getProductBySlug,
  getRelatedProducts,
} from "@/data/catalogue/products-repository"
import { ProductDetailView } from "@/components/product-detail/product-detail-view"
import { ProductDetailSkeleton } from "@/components/feedback/skeletons"

interface ProductPageProps {
  params: Promise<{ slug: string }>
}

/**
 * The site layout's navigation reads the pathname outside a Suspense boundary.
 * Known slugs are still prerendered at build time; this lets Next.js regenerate
 * them on the server after a CMS publish or cache revalidation instead of
 * failing the static-shell check (which returned HTTP 500 in production).
 */
export const instant = false

export function generateStaticParams() {
  return ALL_CATALOGUE_PRODUCTS.map((product: CatalogueProduct) => ({
    slug: product.slug,
  }))
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params
  const product = getProductBySlug(slug)

  if (!product) {
    return {
      title: "Product Not Found | Saraswati Technologies",
      description: "The requested SAP system or environment could not be found.",
    }
  }

  return {
    title: `${product.title} (${product.deployment}) - Enterprise SAP Hosting`,
    description: `${product.shortDescription} Provisioned with 24x7 Basis support and secure remote access by Saraswati Technologies.`,
    openGraph: {
      title: `${product.title} | Saraswati Technologies`,
      description: product.shortDescription,
    },
  }
}

/** Reads URL data inside the Suspense boundary so the route shell stays shareable. */
async function ProductDetailContent({ params }: ProductPageProps) {
  const { slug } = await params
  const product = getProductBySlug(slug)

  if (!product) {
    notFound()
  }

  const relatedProducts = getRelatedProducts(product, 8)

  return <ProductDetailView product={product} relatedProducts={relatedProducts} />
}

export default function ProductDetailPage({ params }: ProductPageProps) {
  return (
    <Suspense fallback={<ProductDetailSkeleton />}>
      <ProductDetailContent params={params} />
    </Suspense>
  )
}
