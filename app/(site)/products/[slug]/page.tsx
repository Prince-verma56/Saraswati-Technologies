import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { ALL_CATALOGUE_PRODUCTS, type CatalogueProduct } from "@/data/catalogue/products-data"
import { ProductDetailView } from "@/components/product-detail/product-detail-view"
import { detailToCatalogueProduct, readCatalogueProduct, readCatalogueRelated } from "@/lib/content/products"
import { getAppUrl } from "@/lib/server/env"

interface ProductPageProps {
  params: Promise<{ slug: string }>
}

/**
 * A product's public page, read from PostgreSQL.
 *
 * ## What this used to do, and why it was wrong
 *
 * It resolved the slug against `ALL_CATALOGUE_PRODUCTS` — a TypeScript array
 * compiled into the bundle. A product created and published in the admin
 * panel was saved correctly, invalidated the right caches, and then could
 * never be found here, because this route was not asking the database. The
 * reader that does was already written and called by nothing.
 *
 * ## Why the lookup is not inside a Suspense boundary
 *
 * It used to be, and that quietly broke the 404 as well: `notFound()` thrown
 * inside a boundary is rendered into an already-committed stream, so the
 * response status was **200** while the body said "Not Found". Monitoring saw
 * a healthy page and search engines were invited to index a missing one.
 * Resolving the product before anything is sent makes the status honest —
 * 200 for a published product, a real 404 for anything else.
 *
 * The cost is that the shell no longer streams ahead of the lookup, and it is
 * small: the reader is `use cache`d and tagged, every known slug is
 * prerendered by `generateStaticParams`, and a newly published one is
 * rendered on demand and then cached.
 */
export const instant = false

/**
 * The verified slugs, prerendered at build time.
 *
 * Deliberately *not* the database: a build must not depend on a database
 * being reachable, and anything administered later is rendered on demand
 * (`dynamicParams` is on by default) and cached from then on.
 */
export function generateStaticParams() {
  return ALL_CATALOGUE_PRODUCTS.map((product: CatalogueProduct) => ({ slug: product.slug }))
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params
  const product = await readCatalogueProduct(slug)

  if (!product) {
    return {
      title: "Product Not Found | Saraswati Technologies",
      description: "The requested SAP system or environment could not be found.",
    }
  }

  // The administrator's own SEO fields win; the generated sentences are the
  // fallback, not an override of something a person wrote.
  const title = product.seoTitle || `${product.title} (${product.deployment}) - Enterprise SAP Hosting`
  const description =
    product.seoDescription ||
    `${product.shortDescription} Provisioned with 24x7 Basis support and secure remote access by Saraswati Technologies.`
  const canonical = product.canonicalPath || `/products/${product.slug}`
  const image = product.seoImage || product.primaryImage

  return {
    title,
    description,
    alternates: { canonical },
    ...(product.seoNoIndex ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: "Saraswati Technologies",
      title: product.seoTitle || `${product.title} | Saraswati Technologies`,
      description: product.seoDescription || product.shortDescription,
      url: new URL(canonical, getAppUrl()).toString(),
      ...(image ? { images: [{ url: image }] } : {}),
    },
  }
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await params
  const product = await readCatalogueProduct(slug)

  // A draft, an archived product, one withheld from the catalogue, or a slug
  // that never existed: all genuinely absent, and all answered with a 404.
  if (!product) notFound()

  const relatedProducts = await readCatalogueRelated(product, 8)

  return <ProductDetailView product={detailToCatalogueProduct(product)} relatedProducts={relatedProducts} />
}
