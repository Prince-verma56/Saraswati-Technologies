import type { Metadata } from "next"
import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { CartDrawer } from "@/components/cart/cart-drawer"
import { NotFoundView } from "@/components/feedback/not-found-view"
import { SearchOverlay } from "@/components/search/search-overlay"

export const metadata: Metadata = {
  title: "Page not found",
  description: "The page you requested is not part of the Saraswati Technologies website.",
}

/**
 * Unmatched URLs render outside the (site) route group, so this boundary brings
 * its own header and footer to keep visitors inside the site.
 */
export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <main className="flex flex-1 flex-col">
        <NotFoundView />
      </main>
      <SiteFooter />
      <CartDrawer />
      <SearchOverlay />
    </div>
  )
}
