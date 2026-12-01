"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { Container } from "@/components/layout/container"
import { SiteBrand } from "./site-brand"
import { DesktopNavigation } from "./desktop-navigation"
import { SiteActions } from "./site-actions"
import { MobileNavigation } from "./mobile-navigation"
import { cn } from "@/lib/utils"

/**
 * Global responsive SiteHeader component.
 * Features brand identity, centered desktop navigation with submenus,
 * search/account/cart triggers, quote CTA, and responsive mobile Sheet drawer.
 *
 * On the homepage hero, starts completely transparent (no background/border).
 * Smoothly transitions to frosted glass upon scrolling down or on other routes.
 */
export function SiteHeader() {
  const pathname = usePathname()
  const isHome = pathname === "/"
  const [isScrolled, setIsScrolled] = React.useState(false)

  React.useEffect(() => {
    if (!isHome) return

    const handleScroll = () => {
      setIsScrolled(window.scrollY > 24)
    }

    handleScroll()
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [isHome])

  const showBackground = !isHome || isScrolled

  return (
    <>
      <header
        id="site-header"
        data-hero-nav
        data-entry-state={isHome ? "loading" : undefined}
        className={cn(
          "fixed top-0 inset-x-0 z-40 w-full transition-[background-color,border-color,box-shadow,backdrop-filter] duration-300 ease-in-out",
          showBackground
            ? "bg-background/85 backdrop-blur-md border-b border-border/70 shadow-xs"
            : "bg-transparent border-b border-transparent shadow-none"
        )}
      >
        <Container fluid className="flex items-center justify-between h-16 sm:h-18 px-4 sm:px-8 md:px-10 lg:px-14 xl:px-16 2xl:px-20 max-w-[1680px] mx-auto">
          {/* Left: Brand Identity */}
          <div data-hero-nav-brand className="flex items-center shrink-0">
            <SiteBrand />
          </div>

          {/* Center: Desktop Navigation (Lg+ only) */}
          <div className="hidden lg:flex items-center justify-center flex-1 mx-6">
            <DesktopNavigation />
          </div>

          {/* Right: Actions & Mobile Drawer Trigger */}
          <div data-hero-nav-actions className="flex items-center gap-2 sm:gap-3">
            <SiteActions />
            <MobileNavigation />
          </div>
        </Container>
      </header>

      {/* Spacer for non-homepage routes so page content is never hidden behind the fixed header */}
      {!isHome && <div className="h-16 sm:h-18 shrink-0 pointer-events-none" aria-hidden="true" />}
    </>
  )
}
