import { Container } from "@/components/layout/container"
import { SiteBrand } from "./site-brand"
import { DesktopNavigation } from "./desktop-navigation"
import { SiteActions } from "./site-actions"
import { MobileNavigation } from "./mobile-navigation"

/**
 * Global responsive SiteHeader component.
 * Features brand identity, centered desktop navigation with submenus,
 * search/account/cart triggers, quote CTA, and responsive mobile Sheet drawer.
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 w-full bg-background/85 backdrop-blur-md border-b border-border/70 transition-all">
      <Container className="flex items-center justify-between h-16 sm:h-18">
        {/* Left: Brand Identity */}
        <div className="flex items-center shrink-0">
          <SiteBrand />
        </div>

        {/* Center: Desktop Navigation (Lg+ only) */}
        <div className="hidden lg:flex items-center justify-center flex-1 mx-6">
          <DesktopNavigation />
        </div>

        {/* Right: Actions & Mobile Drawer Trigger */}
        <div className="flex items-center gap-2 sm:gap-3">
          <SiteActions />
          <MobileNavigation />
        </div>
      </Container>
    </header>
  )
}
