import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { CartDrawer } from "@/components/cart/cart-drawer"
import { MotionSurface } from "@/components/animation/motion-surface"
import { RouteScrollManager } from "@/components/providers/route-scroll-manager"

export default function SiteLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      <SiteHeader />
      <RouteScrollManager />
      <MotionSurface>
        <main className="flex-1 flex flex-col">{children}</main>
        <SiteFooter />
      </MotionSurface>
      <CartDrawer />
    </div>
  )
}
