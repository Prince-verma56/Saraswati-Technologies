import type { Metadata } from "next"
import { CouponManager } from "@/components/admin/coupons/coupon-manager"
import { AccessDenied, PageHeader } from "@/components/admin/ui/primitives"
import { ALL_CATALOGUE_PRODUCTS } from "@/data/catalogue/products-data"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { listCoupons } from "@/lib/server/services/coupon-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Coupons" }

export default async function CouponsPage() {
  const admin = await requireAdminPage()
  if (!can(admin, "coupons.view")) return <AccessDenied what="coupons" />

  const coupons = await listCoupons()
  const products = ALL_CATALOGUE_PRODUCTS.map((product) => ({ slug: product.slug, title: product.title })).sort((a, b) =>
    a.title.localeCompare(b.title)
  )

  return (
    <>
      <PageHeader
        title="Coupons"
        description="Discount codes customers can apply at checkout. Every code is validated on the server against its window, its eligibility rules and its redemption limit — nothing here can be bypassed from a browser."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Coupons" }]}
      />
      <CouponManager
        coupons={coupons}
        products={products}
        canEdit={can(admin, "coupons.edit")}
        canCreate={can(admin, "coupons.create")}
        canDelete={can(admin, "coupons.delete")}
      />
    </>
  )
}
