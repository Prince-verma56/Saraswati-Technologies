import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { ALL_CATALOGUE_PRODUCTS, CatalogueProduct } from "@/data/catalogue/products-data"
import {
  getProductBySlug,
  getRelatedProducts,
} from "@/data/catalogue/products-repository"
import { ProductDetailView } from "@/components/product-detail/product-detail-view"

interface ProductPageProps {
  params: Promise<{ slug: string }>
}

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
    description: `${product.shortDescription} Provisioned with 24x7 Basis support, automated backups, and encrypted remote access by Saraswati Technologies.`,
    openGraph: {
      title: `${product.title} | Saraswati Technologies`,
      description: product.shortDescription,
    },
  }
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await params
  const product = getProductBySlug(slug)

  if (!product) {
    notFound()
  }

  const relatedProducts = getRelatedProducts(product, 4)

  return <ProductDetailView product={product} relatedProducts={relatedProducts} />
}
