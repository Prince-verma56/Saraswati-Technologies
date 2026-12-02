import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { CartDrawer } from "@/components/cart/cart-drawer"
import { MotionSurface } from "@/components/animation/motion-surface"
import { RouteScrollManager } from "@/components/providers/route-scroll-manager"
import { WhatsAppFab } from "@/components/site/whatsapp-fab"
import { RouteProgress } from "@/components/animation/route-progress"
import { SearchOverlay } from "@/components/search/search-overlay"

export default function SiteLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      <RouteProgress />
      <SiteHeader />
      <RouteScrollManager />
      <MotionSurface>
        <main className="flex-1 flex flex-col">{children}</main>
        <SiteFooter />
      </MotionSurface>
      <CartDrawer />
      <WhatsAppFab />
      <SearchOverlay />
    </div>
  )
}
