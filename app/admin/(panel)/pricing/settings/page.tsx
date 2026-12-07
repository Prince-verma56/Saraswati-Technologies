import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { CommerceSettingsForm } from "@/components/admin/pricing/commerce-settings-form"
import { AccessDenied, PageHeader } from "@/components/admin/ui/primitives"
import { Button } from "@/components/ui/button"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { listProductPricing } from "@/lib/server/services/product-pricing-service"
import { readCommerceSettings } from "@/lib/server/services/settings-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Pricing & tax settings" }

export default async function CommerceSettingsPage() {
  const admin = await requireAdminPage()
  if (!can(admin, "pricing.view")) return <AccessDenied what="pricing settings" />

  const [{ version, ...settings }, products] = await Promise.all([readCommerceSettings(), listProductPricing()])

  // Priced products still relying on no tax rate at all — the page offers to fix them in one action.
  const productsWithoutRate = products.filter(
    (item) =>
      item.pricing.priceAmount !== null &&
      (item.pricing.pricingMode === "fixed" || item.pricing.pricingMode === "from") &&
      item.pricing.taxRatePercent === null
  ).length

  return (
    <>
      <PageHeader
        title="Pricing & tax settings"
        description="The tax the business charges and the currencies prices may be shown in. These apply across the whole catalogue; a product can override the tax rate in its own editor."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Products", href: "/admin/products" }, { label: "Pricing & tax settings" }]}
        actions={
          <Button variant="outline" className="rounded-lg" render={<Link href="/admin/products" />}>
            <ArrowLeft className="size-4" /> All products
          </Button>
        }
      />
      <CommerceSettingsForm
        key={version}
        initial={settings}
        version={version}
        canEdit={can(admin, "pricing.edit")}
        productsWithoutRate={productsWithoutRate}
      />
    </>
  )
}
