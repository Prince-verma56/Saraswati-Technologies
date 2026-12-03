import type { Metadata } from "next"
import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { CartDrawer } from "@/components/cart/cart-drawer"
import { NotFoundView } from "@/components/feedback/not-found-view"
import { SearchOverlay } from "@/components/search/search-overlay"
import { SiteSettingsProvider } from "@/components/site/site-settings-provider"
import { getCompanySettings } from "@/lib/content/site"

export const metadata: Metadata = {
  title: "Page not found",
  description: "The page you requested is not part of the Saraswati Technologies website.",
}

/**
 * Unmatched URLs render outside the (site) route group, so this boundary brings
 * its own header and footer (and the managed company settings they display).
 */
export default async function NotFound() {
  const { logoImage: _logoImage, ...settings } = await getCompanySettings()
  void _logoImage
  return (
    <SiteSettingsProvider value={settings}>
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <SiteHeader />
        <main className="flex flex-1 flex-col">
          <NotFoundView />
        </main>
        <SiteFooter />
        <CartDrawer />
        <SearchOverlay />
      </div>
    </SiteSettingsProvider>
  )
}
