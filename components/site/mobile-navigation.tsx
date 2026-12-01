"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { SiteBrand } from "./site-brand"
import { MAIN_NAVIGATION, HEADER_ACTIONS } from "@/content/navigation"
import { Menu, Search, User, ShoppingBag, ArrowUpRight, Phone, Mail } from "lucide-react"
import { cn } from "@/lib/utils"

export function MobileNavigation() {
  const [open, setOpen] = React.useState(false)
  const pathname = usePathname()

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden w-9 h-9 rounded-full border border-border/70 text-ink hover:bg-surface-soft hover:text-deep-blue outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Open navigation menu"
          />
        }
      >
        <Menu className="size-4" />
      </SheetTrigger>

      <SheetContent
        side="right"
        className="w-[85vw] max-w-[380px] p-0 flex flex-col h-full bg-background border-l border-border"
      >
        {/* Header / Brand identity */}
        <SheetHeader className="p-4 border-b border-border/70 flex flex-row items-center justify-between text-left">
          <div>
            <SiteBrand onClick={() => setOpen(false)} />
            <SheetTitle className="sr-only">Mobile Navigation Menu</SheetTitle>
            <SheetDescription className="sr-only">
              Browse Saraswati Technologies enterprise SAP solutions, products, and services.
            </SheetDescription>
          </div>
        </SheetHeader>

        {/* Quick Utility Actions Row */}
        <div className="grid grid-cols-3 gap-2 p-3 bg-surface-soft/60 border-b border-border/60">
          <Link
            href={HEADER_ACTIONS.search.href}
            onClick={() => setOpen(false)}
            className="flex flex-col items-center justify-center p-2 rounded-lg bg-surface border border-border text-center text-xs font-medium text-ink hover:border-primary/40 hover:text-deep-blue transition-all min-h-[44px]"
          >
            <Search className="size-4 mb-1 text-primary" />
            <span>Search</span>
          </Link>
          <Link
            href={HEADER_ACTIONS.account.href}
            onClick={() => setOpen(false)}
            className="flex flex-col items-center justify-center p-2 rounded-lg bg-surface border border-border text-center text-xs font-medium text-ink hover:border-primary/40 hover:text-deep-blue transition-all min-h-[44px]"
          >
            <User className="size-4 mb-1 text-primary" />
            <span>Account</span>
          </Link>
          <Link
            href={HEADER_ACTIONS.cart.href}
            onClick={() => setOpen(false)}
            className="flex flex-col items-center justify-center p-2 rounded-lg bg-surface border border-border text-center text-xs font-medium text-ink hover:border-primary/40 hover:text-deep-blue transition-all min-h-[44px]"
          >
            <ShoppingBag className="size-4 mb-1 text-primary" />
            <span>Cart</span>
          </Link>
        </div>

        {/* Scrollable Navigation Area */}
        <div data-lenis-prevent className="flex-1 overflow-y-auto px-4 py-2">
          {/* Top Links */}
          <div className="border-b border-border/50 py-2">
            <Link
              href="/"
              onClick={() => setOpen(false)}
              className={cn(
                "flex items-center justify-between py-2.5 px-3 rounded-lg text-sm font-medium transition-colors min-h-[44px]",
                pathname === "/"
                  ? "bg-primary/10 text-primary font-semibold"
                  : "text-ink hover:bg-surface-soft"
              )}
            >
              <span>Home</span>
            </Link>
          </div>

          {/* Accordion for Solutions, Products, Services */}
          <Accordion className="w-full">
            {MAIN_NAVIGATION.filter((item) => item.children && item.children.length > 0).map(
              (item) => (
                <AccordionItem key={item.title} value={item.title}>
                  <AccordionTrigger className="text-sm font-medium text-ink py-3 px-3 hover:bg-surface-soft rounded-lg min-h-[44px]">
                    <span>{item.title}</span>
                  </AccordionTrigger>
                  <AccordionContent className="pt-1 pb-3 pl-4 pr-2 space-y-1">
                    {item.children?.map((sub) => (
                      <Link
                        key={sub.title}
                        href={sub.href}
                        onClick={() => setOpen(false)}
                        className="flex flex-col p-2 rounded-lg hover:bg-surface-soft transition-colors min-h-[44px] justify-center"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-ink">
                            {sub.title}
                          </span>
                          {sub.badge && (
                            <span className="text-[10px] font-medium px-1.5 py-0.2 rounded-full bg-primary/10 text-primary">
                              {sub.badge}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
                          {sub.description}
                        </span>
                      </Link>
                    ))}
                    <div className="pt-1 border-t border-border/40">
                      <Link
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary py-1.5 px-2 hover:underline"
                      >
                        <span>View All {item.title}</span>
                        <ArrowUpRight className="size-3" />
                      </Link>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              )
            )}
          </Accordion>

          {/* Secondary Links */}
          <div className="border-t border-border/50 py-2 space-y-0.5">
            <Link
              href="/about"
              onClick={() => setOpen(false)}
              className={cn(
                "flex items-center justify-between py-2.5 px-3 rounded-lg text-sm font-medium transition-colors min-h-[44px]",
                pathname === "/about"
                  ? "bg-primary/10 text-primary font-semibold"
                  : "text-ink hover:bg-surface-soft"
              )}
            >
              <span>About Saraswati</span>
            </Link>
            <Link
              href="/reviews"
              onClick={() => setOpen(false)}
              className={cn(
                "flex items-center justify-between py-2.5 px-3 rounded-lg text-sm font-medium transition-colors min-h-[44px]",
                pathname === "/reviews"
                  ? "bg-primary/10 text-primary font-semibold"
                  : "text-ink hover:bg-surface-soft"
              )}
            >
              <span>Client Stories &amp; Reviews</span>
            </Link>
            <Link
              href="/contact"
              onClick={() => setOpen(false)}
              className={cn(
                "flex items-center justify-between py-2.5 px-3 rounded-lg text-sm font-medium transition-colors min-h-[44px]",
                pathname === "/contact"
                  ? "bg-primary/10 text-primary font-semibold"
                  : "text-ink hover:bg-surface-soft"
              )}
            >
              <span>Contact Us</span>
            </Link>
          </div>

          {/* Verified Contact Info in Drawer */}
          <div className="p-3 my-2 rounded-xl bg-surface-soft/80 border border-border text-xs text-muted-foreground space-y-1.5">
            <div className="flex items-center gap-2 text-ink font-medium">
              <Phone className="size-3.5 text-primary shrink-0" />
              <span>+91-701-462-1884</span>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="size-3.5 text-primary shrink-0" />
              <span>support@saraswatitechnologies.in</span>
            </div>
            <p className="text-[11px] text-muted-foreground/80 pt-1">
              24X7X365 Operations • Sri Ganganagar, Rajasthan
            </p>
          </div>
        </div>

        {/* Footer Drawer Action CTA */}
        <div className="p-4 border-t border-border bg-surface-soft/40">
          <SheetClose render={<div className="w-full" />}>
            <Link
              href="/contact"
              onClick={() => setOpen(false)}
              className="flex items-center justify-center gap-2 w-full py-3 px-4 rounded-xl bg-ink text-white text-sm font-semibold hover:bg-deep-blue active:scale-98 transition-all shadow-xs min-h-[44px]"
            >
              <span>Get a Quote</span>
              <ArrowUpRight className="size-4" />
            </Link>
          </SheetClose>
        </div>
      </SheetContent>
    </Sheet>
  )
}
