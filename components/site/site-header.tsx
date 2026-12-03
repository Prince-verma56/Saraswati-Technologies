"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { Container } from "@/components/layout/container"
import { SiteBrand } from "./site-brand"
import { DesktopNavigation } from "./desktop-navigation"
import { SiteActions } from "./site-actions"
import { MobileNavigation } from "./mobile-navigation"
import { cn } from "@/lib/utils"

const announcementItems = [
  "Trusted SAP Silver Partner",
  "SAP Implementation",
  "Managed SAP Hosting",
  "SAP S/4HANA & HANA",
  "Application Management Services",
  "Enterprise Security",
  "24/7 Global Support",
]

/**
 * Announcement strip: permanently fixed at the very top of the homepage — it
 * never scrolls away — with the navbar always sitting directly beneath it.
 */
function AnnouncementTicker() {
  return (
    <div className="hero-announcement fixed inset-x-0 top-0 z-50 h-9 overflow-hidden bg-[#07152f] text-white sm:h-10" role="region" aria-label="Saraswati Technologies services">
      <span className="sr-only">Trusted SAP Silver Partner. SAP Implementation. Managed SAP Hosting. SAP S/4HANA and HANA. Application Management Services. Enterprise Security. 24/7 Global Support.</span>
      <div className="hero-announcement-track flex h-full w-max items-center" aria-hidden="true">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex h-full shrink-0 items-center">
            {announcementItems.map((item, index) => (
              <span key={`${copy}-${item}`} className="inline-flex h-full items-center gap-2 px-5 text-[10px] font-semibold tracking-wide sm:px-7 sm:text-xs">
                <span className="size-1.5 rounded-full bg-[#4b91ff]" />
                {item}
                {index < announcementItems.length - 1 && <span className="ml-4 h-4 w-px bg-white/20 sm:ml-6" />}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Global responsive SiteHeader component.
 * Features brand identity, centered desktop navigation with submenus,
 * search/account/cart triggers, quote CTA, and responsive mobile Sheet drawer.
 *
 * Scroll behaviour: on the homepage the bar starts as a slightly narrower
 * floating capsule under the (always-visible) announcement strip, and on
 * scroll eases into the full-width flush bar with an opaque blurred surface,
 * bottom border and slightly reduced height. The width step is deliberately
 * small and quick (~400 ms), never the old dramatic dock-to-full morph.
 */
export function SiteHeader() {
  const pathname = usePathname()
  const isHome = pathname === "/"
  const [isScrolled, setIsScrolled] = React.useState(false)

  React.useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 24)
    }

    handleScroll()
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  // Floating capsule state: homepage top, under the always-visible strip.
  const floating = isHome && !isScrolled

  return (
    <>
      {isHome && <AnnouncementTicker />}
      <header
        id="site-header"
        data-floating={floating ? "true" : "false"}
        className={cn(
          "fixed inset-x-0 z-40 w-full transition-[background-color,border-color,box-shadow] duration-300 ease-out",
          isHome ? "top-9 sm:top-10" : "top-0",
          floating
            ? "border-b border-transparent bg-transparent shadow-none"
            : "border-b border-border/70 bg-background/90 shadow-xs backdrop-blur-md"
        )}
      >
        <Container
          fluid
          className={cn(
            "site-header-bar mx-auto flex max-w-[1680px] items-center justify-between px-4 sm:px-8 md:px-10 lg:px-14 xl:px-16 2xl:px-20",
            "transition-[height] duration-300 ease-out",
            isScrolled ? "h-14 sm:h-16" : "h-16 sm:h-18",
            // Subtly narrower floating capsule; eases to the full bar on scroll.
            floating && "xl:max-w-[88rem] xl:px-8 2xl:max-w-[96rem] 2xl:px-10"
          )}
        >
          {/* Left: Brand Identity */}
          <div className="flex items-center shrink-0">
            <SiteBrand />
          </div>

          {/* Center: Desktop Navigation (Lg+ only) */}
          <div className="hidden xl:flex items-center justify-center flex-1 mx-6">
            <DesktopNavigation />
          </div>

          {/* Right: Actions & Mobile Drawer Trigger */}
          <div className="flex items-center gap-2 sm:gap-3">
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
