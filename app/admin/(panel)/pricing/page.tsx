import { redirect } from "next/navigation"

/**
 * The product list used to live here, showing the catalogue with its prices.
 * Products now have one surface at /admin/products, which lists the same
 * catalogue with full editing, so this route forwards rather than offering a
 * second list of the same products.
 *
 * The per-product pricing editor at /admin/pricing/[slug] is unchanged and is
 * still where a price is edited — the product editor links straight to it.
 */
export default function PricingIndexPage() {
  redirect("/admin/products")
}
