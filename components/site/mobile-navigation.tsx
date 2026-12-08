"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Dialog } from "@base-ui/react/dialog"
import { ArrowUpRight, ChevronDown, Mail, Phone, Search, ShoppingBag, User, X } from "lucide-react"
import { MAIN_NAVIGATION, HEADER_ACTIONS } from "@/content/navigation"
import { useSiteSettings } from "@/components/site/site-settings-provider"
import { phoneHref } from "@/lib/content/contact-links"
import { SiteBrand } from "@/components/site/site-brand"
import { LineLink } from "@/components/ui/skiper-ui/skiper40"
import { openSearch } from "@/components/search/search-store"
import { CurrencySwitcher } from "@/components/site/currency-switcher"
import { useCommerce } from "@/components/providers/commerce-provider"
import { cn } from "@/lib/utils"

const EXTRA_LINKS = [
  { title: "Client Stories & Reviews", href: "/reviews" },
  { title: "Contact Us", href: "/contact" },
]

/**
 * Full-screen navigation for widths below the desktop bar (< 1280 px).
 *
 * Base UI modal Dialog: focus trap, Escape, scroll lock and focus restoration to
 * the menu button. The surface blooms open from the button as a circular
 * clip-path; content follows in one short stagger (brand → close → shortcuts →
 * links → CTA) so the menu is usable almost immediately. Sections expand as a
 * single-open accordion with grid-row height animation.
 */
export function MobileNavigation() {
  const [open, setOpen] = React.useState(false)
  const [expanded, setExpanded] = React.useState<string | null>(null)
  const pathname = usePathname()
  const { cartCount, openCartDrawer } = useCommerce()
  const settings = useSiteSettings()

  const close = () => setOpen(false)
  const afterClose = (action: () => void) => {
    setOpen(false)
    window.setTimeout(action, 220)
  }

  const items = [...MAIN_NAVIGATION, ...EXTRA_LINKS.map((link) => ({ ...link, children: undefined }))]

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setExpanded(null)
      }}
    >
      <Dialog.Trigger
        aria-label="Open navigation menu"
        className="flex size-10 items-center justify-center rounded-full bg-ink text-white shadow-[0_10px_24px_-12px_rgba(17,26,58,0.7)] outline-none transition-colors hover:bg-deep-blue focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:size-11 xl:hidden"
      >
        <span aria-hidden="true" className="flex w-4 flex-col items-end gap-[5px]">
          <span className="h-[1.5px] w-4 rounded-full bg-current" />
          <span className="h-[1.5px] w-2.5 rounded-full bg-current" />
        </span>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Popup
          data-lenis-prevent
          className="mobile-nav fixed inset-0 z-[65] flex h-[100dvh] w-screen flex-col overflow-hidden pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] outline-none"
        >
          <Dialog.Title className="sr-only">Site navigation</Dialog.Title>
          <Dialog.Description className="sr-only">Browse Saraswati Technologies solutions, products and services.</Dialog.Description>

          {/* Header row */}
          <div className="flex items-center justify-between px-5 pt-4 sm:px-8">
            <div className="mobile-nav-item" style={{ "--i": 0 } as React.CSSProperties}>
              <SiteBrand onClick={close} />
            </div>
            <Dialog.Close
              aria-label="Close navigation menu"
              className="mobile-nav-item flex size-11 items-center justify-center rounded-full bg-ink text-white transition-[background-color,transform] duration-300 hover:rotate-90 hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              style={{ "--i": 1 } as React.CSSProperties}
            >
              <X className="size-5" />
            </Dialog.Close>
          </div>

          {/* Quick actions */}
          <div className="mobile-nav-item mt-5 grid grid-cols-3 gap-2 px-5 sm:px-8" style={{ "--i": 2 } as React.CSSProperties}>
            <button type="button" onClick={() => afterClose(openSearch)} className="hero-glass flex h-14 items-center justify-center gap-2 rounded-2xl text-sm font-semibold text-ink active:scale-[0.98]">
              <Search className="size-4 text-primary" />
              Search
            </button>
            <Link href={HEADER_ACTIONS.account.href} onClick={close} className="hero-glass flex h-14 items-center justify-center gap-2 rounded-2xl text-sm font-semibold text-ink active:scale-[0.98]">
              <User className="size-4 text-primary" />
              Account
            </Link>
            <button type="button" onClick={() => afterClose(openCartDrawer)} className="hero-glass flex h-14 items-center justify-center gap-2 rounded-2xl text-sm font-semibold text-ink active:scale-[0.98]">
              <ShoppingBag className="size-4 text-primary" />
              Bag
              {cartCount > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">{cartCount}</span>}
            </button>
          </div>

          {/* Currency lives here on the narrowest phones, where the bar has no
              room for it beside the logo. It renders nothing until an
              administrator has published a rate. */}
          <div className="mobile-nav-item mt-2 px-5 min-[401px]:hidden sm:px-8" style={{ "--i": 2.5 } as React.CSSProperties}>
            <CurrencySwitcher className="w-full justify-center" />
          </div>

          {/* Primary navigation */}
          <nav aria-label="Main" className="mt-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 sm:px-8">
            <ul className="divide-y divide-ink/[0.07]">
              {items.map((item, index) => {
                const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
                const hasChildren = Boolean(item.children?.length)
                const isExpanded = expanded === item.title
                const panelId = `mobile-nav-${item.title.toLowerCase().replace(/[^a-z]+/g, "-")}`

                return (
                  <li key={item.title} className="mobile-nav-item" style={{ "--i": 3 + index } as React.CSSProperties}>
                    {hasChildren ? (
                      <>
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          aria-controls={panelId}
                          onClick={() => setExpanded(isExpanded ? null : item.title)}
                          className="flex w-full items-center gap-4 py-4 text-left"
                        >
                          <span className="w-6 font-mono text-[11px] text-primary">{String(index + 1).padStart(2, "0")}</span>
                          <span className={cn("flex-1 text-[1.65rem] font-semibold leading-none tracking-[-0.03em] sm:text-3xl", isActive ? "text-primary" : "text-ink")}>
                            {item.title}
                          </span>
                          <span className={cn("flex size-9 items-center justify-center rounded-full border transition-[transform,background-color,border-color,color] duration-500", isExpanded ? "rotate-180 border-ink bg-ink text-white" : "border-ink/15 text-ink")}>
                            <ChevronDown className="size-4" />
                          </span>
                        </button>
                        <div id={panelId} className={cn("mobile-nav-panel grid", isExpanded && "is-open")}>
                          <div className="min-h-0 overflow-hidden">
                            <ul className="space-y-1 pb-4 pl-10">
                              {item.children?.map((sub, subIndex) => (
                                <li key={sub.title} className="mobile-nav-sub" style={{ "--j": subIndex } as React.CSSProperties}>
                                  <Link href={sub.href} onClick={close} tabIndex={isExpanded ? 0 : -1} className="block rounded-xl px-3 py-2.5 transition-colors hover:bg-white/70">
                                    <span className="flex items-center gap-2 text-[15px] font-semibold text-ink">
                                      {sub.title}
                                      {sub.badge && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">{sub.badge}</span>}
                                    </span>
                                    <span className="mt-0.5 block text-xs leading-snug text-body/75">{sub.description}</span>
                                  </Link>
                                </li>
                              ))}
                              <li className="mobile-nav-sub" style={{ "--j": item.children?.length ?? 0 } as React.CSSProperties}>
                                <Link href={item.href} onClick={close} tabIndex={isExpanded ? 0 : -1} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-bold text-primary">
                                  View all {item.title.toLowerCase()} <ArrowUpRight className="size-3.5" />
                                </Link>
                              </li>
                            </ul>
                          </div>
                        </div>
                      </>
                    ) : (
                      <Link href={item.href} onClick={close} aria-current={isActive ? "page" : undefined} className="group flex items-center gap-4 py-4">
                        <span className="w-6 font-mono text-[11px] text-primary">{String(index + 1).padStart(2, "0")}</span>
                        <span className={cn("flex-1 text-[1.65rem] font-semibold leading-none tracking-[-0.03em] transition-colors sm:text-3xl", isActive ? "text-primary" : "text-ink group-hover:text-primary")}>
                          {item.title}
                        </span>
                        <ArrowUpRight className="size-5 text-ink/30 transition-[color,transform] duration-300 group-hover:rotate-45 group-hover:text-primary" />
                      </Link>
                    )}
                  </li>
                )
              })}
            </ul>
          </nav>

          {/* Bottom CTA */}
          <div className="mobile-nav-item border-t border-ink/[0.07] px-5 pb-5 pt-4 sm:px-8" style={{ "--i": 3 + items.length } as React.CSSProperties}>
            <Link
              href={HEADER_ACTIONS.quote.href}
              onClick={close}
              className="group flex h-14 items-center justify-between rounded-full bg-ink pl-6 pr-2 text-base font-bold text-white transition-colors hover:bg-primary"
            >
              Get a Quote
              <span className="flex size-10 items-center justify-center rounded-full bg-white/15 transition-transform duration-500 group-hover:rotate-45">
                <ArrowUpRight className="size-4" />
              </span>
            </Link>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs text-body/80">
              <span className="inline-flex items-center gap-1.5">
                <Phone aria-hidden="true" className="size-3.5 text-primary" />
                <LineLink href={phoneHref(settings.primaryPhone)} className="transition-colors hover:text-primary">
                  {settings.primaryPhone}
                </LineLink>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Mail aria-hidden="true" className="size-3.5 text-primary" />
                <LineLink href={`mailto:${settings.supportEmail}`} className="transition-colors hover:text-primary">
                  {settings.supportEmail}
                </LineLink>
              </span>
            </div>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
