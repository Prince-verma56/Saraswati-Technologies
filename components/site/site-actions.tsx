import Link from "next/link"
import { Search, User, ShoppingBag, ArrowUpRight } from "lucide-react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { HEADER_ACTIONS } from "@/content/navigation"

export function SiteActions() {
  return (
    <div className="flex items-center gap-2">
      {/* Search Action */}
      <Tooltip>
        <TooltipTrigger
          className="flex items-center justify-center w-8 h-8 rounded-full border border-border/80 bg-surface text-ink hover:text-primary hover:border-primary/40 hover:bg-surface-soft transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring"
          render={<Link href={HEADER_ACTIONS.search.href} aria-label="Search SAP products" />}
        >
          <Search className="size-3.5" />
        </TooltipTrigger>
        <TooltipContent side="bottom">
          <p className="text-xs">Search Products &amp; Systems</p>
        </TooltipContent>
      </Tooltip>

      {/* Account Action */}
      <Tooltip>
        <TooltipTrigger
          className="flex items-center justify-center w-8 h-8 rounded-full border border-border/80 bg-surface text-ink hover:text-primary hover:border-primary/40 hover:bg-surface-soft transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring"
          render={<Link href={HEADER_ACTIONS.account.href} aria-label="My Account" />}
        >
          <User className="size-3.5" />
        </TooltipTrigger>
        <TooltipContent side="bottom">
          <p className="text-xs">My Account &amp; Orders</p>
        </TooltipContent>
      </Tooltip>

      {/* Cart Action */}
      <Tooltip>
        <TooltipTrigger
          className="flex items-center justify-center w-8 h-8 rounded-full border border-border/80 bg-surface text-ink hover:text-primary hover:border-primary/40 hover:bg-surface-soft transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring relative"
          render={<Link href={HEADER_ACTIONS.cart.href} aria-label="View Shopping Cart" />}
        >
          <ShoppingBag className="size-3.5" />
        </TooltipTrigger>
        <TooltipContent side="bottom">
          <p className="text-xs">Shopping Cart</p>
        </TooltipContent>
      </Tooltip>

      {/* Primary Conversion CTA */}
      <Link
        href={HEADER_ACTIONS.quote.href}
        className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-ink text-white text-xs font-semibold hover:bg-deep-blue active:scale-98 transition-all shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ml-1"
      >
        <span>Get a Quote</span>
        <ArrowUpRight className="size-3.5 text-white/90" />
      </Link>
    </div>
  )
}
