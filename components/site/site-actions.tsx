"use client"

import * as React from "react"
import Link from "next/link"
import { Search, User, ShoppingBag, ArrowUpRight } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { HEADER_ACTIONS } from "@/content/navigation"
import { useCommerce } from "@/components/providers/commerce-provider"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { openSearch } from "@/components/search/search-store"
import { CurrencySwitcher } from "@/components/site/currency-switcher"
import { cn } from "@/lib/utils"

function CartCount({ count }: { count: number }) {
  const prefersReducedMotion = useReducedMotion()
  return (
    <span className="relative flex h-6 min-w-6 items-center justify-center overflow-hidden rounded-full bg-primary px-1.5 text-[11px] font-bold tabular-nums text-white">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={count}
          initial={prefersReducedMotion ? false : { y: "100%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={prefersReducedMotion ? undefined : { y: "-100%", opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        >
          {count}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/**
 * Header action cluster: one frosted pill grouping search, account and bag
 * (labelled where space allows), followed by the primary quote CTA. On phones
 * the bag stays visible next to the menu button.
 */
export function SiteActions() {
  const { cartCount, openCartDrawer } = useCommerce()

  return (
    <div className="flex shrink-0 items-center gap-1.5 xl:gap-2">
      {/* On phones the glass pill is hidden, so the switcher stands on its own.
          Below 400px even that does not fit beside the logo and the two
          buttons, so it moves into the menu sheet instead of squeezing them. */}
      <CurrencySwitcher className="hidden min-[401px]:flex sm:hidden" />
      <div className="hero-glass hidden h-11 shrink-0 items-center gap-0.5 rounded-full p-1 sm:flex">
        <button
          type="button"
          onClick={openSearch}
          aria-label="Search SAP products (Ctrl+K)"
          aria-haspopup="dialog"
          className="group flex h-9 items-center gap-2 rounded-full px-3 text-[13px] font-semibold text-ink transition-colors hover:bg-white hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Search className="size-4" />
          <span className="hidden 2xl:inline">Search</span>
          <kbd className="hidden rounded-md border border-ink/10 bg-white/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground 2xl:inline">Ctrl K</kbd>
        </button>
        {/* Renders nothing until an administrator records a conversion rate. */}
        <CurrencySwitcher className="border-0 bg-transparent" />
        <span aria-hidden="true" className="h-5 w-px bg-ink/10" />
        <Link
          href={HEADER_ACTIONS.account.href}
          aria-label="My account"
          className="flex size-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-white hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <User className="size-4" />
        </Link>
        <button
          id="header-cart-icon"
          type="button"
          onClick={openCartDrawer}
          aria-label={`Open bag (${cartCount} ${cartCount === 1 ? "item" : "items"})`}
          className="flex h-9 items-center gap-2 rounded-full pl-2.5 pr-1.5 text-[13px] font-semibold text-ink transition-colors hover:bg-white hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <ShoppingBag className="size-4" />
          <span className="hidden lg:inline xl:hidden min-[1441px]:inline">Bag</span>
          <CartCount count={cartCount} />
        </button>
      </div>

      {/* Phones: bag only (search/account live in the menu sheet). */}
      <button
        type="button"
        onClick={openCartDrawer}
        aria-label={`Open bag (${cartCount} ${cartCount === 1 ? "item" : "items"})`}
        className="hero-glass relative flex size-10 items-center justify-center rounded-full text-ink sm:hidden"
      >
        <ShoppingBag className="size-4" />
        {cartCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">
            {cartCount}
          </span>
        )}
      </button>

      {/* The one element that must never wrap or clip: it is the primary
          action, and a broken label is the first thing a visitor sees. It
          keeps its own width (`shrink-0`, `whitespace-nowrap`) and takes a
          slightly tighter inset through the laptop band rather than letting
          the label break across two lines. */}
      <Link
        href={HEADER_ACTIONS.quote.href}
        data-analytics-id="global.get-a-quote"
        data-analytics-label="Get a Quote"
        className={cn(
          "group hidden h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-ink pl-4 pr-1.5 text-[12.5px] font-bold leading-none text-white shadow-[0_10px_24px_-12px_rgba(17,26,58,0.7)] transition-[background-color,transform] duration-300 hover:-translate-y-0.5 hover:bg-deep-blue sm:inline-flex",
          "min-[1441px]:gap-2.5 min-[1441px]:pl-5 min-[1441px]:text-[13px]",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        )}
      >
        Get a Quote
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/15 transition-[background-color,transform] duration-500 group-hover:rotate-45 group-hover:bg-primary">
          <ArrowUpRight className="size-4" />
        </span>
      </Link>
    </div>
  )
}
