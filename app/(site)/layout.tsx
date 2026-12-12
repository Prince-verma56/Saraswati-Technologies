import { Suspense } from "react"
import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { CartDrawer } from "@/components/cart/cart-drawer"
import { MotionSurface } from "@/components/animation/motion-surface"
import { RouteScrollManager } from "@/components/providers/route-scroll-manager"
import { WhatsAppFab } from "@/components/site/whatsapp-fab"
import { RouteProgress } from "@/components/animation/route-progress"
import { SearchOverlay } from "@/components/search/search-overlay"
import { SiteSettingsProvider } from "@/components/site/site-settings-provider"
import { PricingProvider } from "@/components/providers/pricing-provider"
import { CatalogueProvider } from "@/components/providers/catalogue-provider"
import { CurrencyProvider } from "@/components/providers/currency-provider"
import { PreviewBanner } from "@/components/site/preview-banner"
import { AnalyticsProvider } from "@/components/analytics/analytics-provider"
import { ConsentBanner } from "@/components/analytics/consent-banner"
import { getBusinessIdentity, getCompanySettings } from "@/lib/content/site"
import { getCurrencyCatalogue } from "@/lib/content/currency"

import { getProductPricingMap } from "@/lib/content/pricing"
import { readCatalogueProducts } from "@/lib/content/products"
import { whatsappLink } from "@/lib/content/contact-links"
import { isAnalyticsEnabled } from "@/lib/content/analytics"

/**
 * Public site chrome. Company contact details and published product prices come
 * from the managed data (cached, invalidated on save), so the footer, navigation,
 * WhatsApp action, contact form and every price on the site share one source.
 */
export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [{ logoImage: _logoImage, ...settings }, pricing, identity, catalogue, analyticsEnabled, products] = await Promise.all([
    getCompanySettings(),
    getProductPricingMap(),
    getBusinessIdentity(),
    getCurrencyCatalogue(),
    isAnalyticsEnabled(),
    // The published product catalogue, so the explorer, search, favourites and
    // the home sections all read what the admin panel actually published
    // rather than a build-time array.
    readCatalogueProducts(),
  ])
  void _logoImage
  // The cookie is read on the client, not here. Reading it in this layout would
  // make every route under it dynamic — 133 pages, including 53 product pages
  // that are worth prerendering. The provider reads it through
  // `useSyncExternalStore`, so hydration still matches exactly.
  const currencyCode = catalogue.settings.defaultDisplayCode
  return (
    <SiteSettingsProvider value={settings}>
      <PricingProvider value={pricing}>
        <CatalogueProvider value={products}>
        <CurrencyProvider catalogue={catalogue} initialCode={currencyCode}>
        <div className="flex flex-col min-h-screen bg-background text-foreground">
          <RouteProgress />
          <SiteHeader />
          <RouteScrollManager />
          <MotionSurface>
            <main className="flex-1 flex flex-col">{children}</main>
            <SiteFooter identity={identity} />
          </MotionSurface>
          <CartDrawer />
          <WhatsAppFab href={whatsappLink(settings, "Hello Saraswati Technologies, I would like to enquire about SAP hosting.")} />
          <SearchOverlay />
          <Suspense fallback={null}>
            <PreviewBanner />
          </Suspense>
          {/*
            Analytics. Both read their state in the browser, so neither makes
            this layout dynamic — the 133 prerendered pages under it stay
            static. `analyticsEnabled` is the owner's master switch, read on
            the server; the visitor's own consent is read on the client.
          */}
          {analyticsEnabled && (
            <Suspense fallback={null}>
              <AnalyticsProvider enabled />
              <ConsentBanner />
            </Suspense>
          )}
        </div>
        </CurrencyProvider>
        </CatalogueProvider>
      </PricingProvider>
    </SiteSettingsProvider>
  )
}
