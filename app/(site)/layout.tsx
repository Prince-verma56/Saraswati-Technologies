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
import { PreviewBanner } from "@/components/site/preview-banner"
import { getCompanySettings } from "@/lib/content/site"
import { whatsappLink } from "@/lib/content/contact-links"

/**
 * Public site chrome. Company contact details come from the managed settings
 * (cached, invalidated on save), so the footer, navigation, WhatsApp action and
 * contact form always share one source.
 */
export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { logoImage: _logoImage, ...settings } = await getCompanySettings()
  void _logoImage
  return (
    <SiteSettingsProvider value={settings}>
      <div className="flex flex-col min-h-screen bg-background text-foreground">
        <RouteProgress />
        <SiteHeader />
        <RouteScrollManager />
        <MotionSurface>
          <main className="flex-1 flex flex-col">{children}</main>
          <SiteFooter />
        </MotionSurface>
        <CartDrawer />
        <WhatsAppFab href={whatsappLink(settings, "Hello Saraswati Technologies, I would like to enquire about SAP hosting.")} />
        <SearchOverlay />
        <Suspense fallback={null}>
          <PreviewBanner />
        </Suspense>
      </div>
    </SiteSettingsProvider>
  )
}
