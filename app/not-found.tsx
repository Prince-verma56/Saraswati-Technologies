import type { Metadata } from "next"
import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { CartDrawer } from "@/components/cart/cart-drawer"
import { NotFoundView } from "@/components/feedback/not-found-view"
import { SearchOverlay } from "@/components/search/search-overlay"
import { SiteSettingsProvider } from "@/components/site/site-settings-provider"
import { PricingProvider } from "@/components/providers/pricing-provider"
import { CurrencyProvider } from "@/components/providers/currency-provider"
import { getCompanySettings } from "@/lib/content/site"
import { getCurrencyCatalogue } from "@/lib/content/currency"
import { getProductPricingMap } from "@/lib/content/pricing"


export const metadata: Metadata = {
  title: "Page not found",
  description: "The page you requested is not part of the Saraswati Technologies website.",
}

/**
 * Unmatched URLs render outside the (site) route group, so this boundary brings
 * its own header and footer (and the managed company settings they display).
 */
export default async function NotFound() {
  // The 404 brings its own chrome, and that chrome includes the bag and the
  // currency selector — so it needs the same providers the site layout mounts.
  const [{ logoImage: _logoImage, ...settings }, pricing, catalogue] = await Promise.all([
    getCompanySettings(),
    getProductPricingMap(),
    getCurrencyCatalogue(),
  ])
  void _logoImage
  // The cookie is deliberately not read here. Next.js prerenders this route,
  // and reading a cookie would make that impossible — while a 404 shows no
  // prices, so the default is all the selector needs to render.
  const currencyCode = catalogue.settings.defaultDisplayCode
  return (
    <SiteSettingsProvider value={settings}>
      <PricingProvider value={pricing}>
        <CurrencyProvider catalogue={catalogue} initialCode={currencyCode}>
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <SiteHeader />
        <main className="flex flex-1 flex-col">
          <NotFoundView />
        </main>
        <SiteFooter />
        <CartDrawer />
        <SearchOverlay />
      </div>
        </CurrencyProvider>
      </PricingProvider>
    </SiteSettingsProvider>
  )
}
