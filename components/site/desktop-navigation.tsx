"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { MAIN_NAVIGATION, NavItem } from "@/content/navigation"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ChevronDown, ArrowRight } from "lucide-react"
import { cn } from "@/lib/utils"

export function DesktopNavigation() {
  const pathname = usePathname()
  /**
   * Every submenu is positioned against the navigation bar rather than against
   * its own trigger. Anchored to the trigger, the panel slid further right with
   * each item — Solutions opened under "Solutions", Services a hundred-odd
   * pixels along, overhanging the bar entirely — so the menu appeared to wander
   * as you moved across it. One anchor means one place: the panel opens at the
   * start of the navigation every time, and only its contents change.
   */
  const navRef = React.useRef<HTMLElement>(null)

  const isItemActive = (item: NavItem) => {
    if (item.href === "/") {
      return pathname === "/"
    }
    return pathname.startsWith(item.href)
  }

  return (
    <nav
      ref={navRef}
      className="hidden min-w-0 shrink items-center gap-0.5 rounded-full border border-border/70 bg-surface-soft/60 px-2 py-1.5 shadow-xs lg:flex min-[1441px]:gap-1.5 min-[1441px]:px-3"
      aria-label="Main Navigation"
    >
      {MAIN_NAVIGATION.map((item) => {
        const active = isItemActive(item)

        // Item with dropdown submenu
        if (item.children && item.children.length > 0) {
          return (
            <DropdownMenu key={item.title}>
              <DropdownMenuTrigger
                openOnHover
                delay={90}
                closeDelay={140}
                className={cn(
                  "group/trigger inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium outline-none transition-all min-[1441px]:gap-1.5 min-[1441px]:px-3.5",
                  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 select-none",
                  active
                    ? "text-primary font-semibold bg-primary/10"
                    : "text-body hover:text-ink hover:bg-white/80"
                )}
                aria-label={`${item.title} submenu`}
              >
                <span>{item.title}</span>
                <ChevronDown className="size-3 text-muted-foreground transition-transform duration-300 group-data-[popup-open]/trigger:rotate-180 group-data-[popup-open]/trigger:text-primary" />
              </DropdownMenuTrigger>

              <DropdownMenuContent
                anchor={navRef}
                align="start"
                sideOffset={12}
                className="nav-dropdown w-[22rem] rounded-2xl border border-white/80 bg-white/92 p-2.5 shadow-[0_30px_60px_-28px_rgba(16,43,117,0.45)] backdrop-blur-xl"
              >
                <div className="mb-1 flex items-center gap-2 px-2.5 pb-2 pt-1 text-[10.5px] font-bold uppercase tracking-[0.16em] text-primary">
                  {item.title}
                </div>
                {item.children.map((sub) => (
                  <DropdownMenuItem
                    key={sub.title}
                    className="group cursor-pointer rounded-xl p-2.5 transition-colors hover:bg-brand-mist focus:bg-brand-mist"
                    render={<Link href={sub.href} />}
                  >
                    <div className="flex flex-col gap-0.5 w-full">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-ink group-hover:text-deep-blue group-focus:text-deep-blue transition-colors">
                          {sub.title}
                        </span>
                        {sub.badge && (
                          <span className="text-[10px] font-medium px-1.5 py-0.2 rounded-full bg-primary/10 text-primary">
                            {sub.badge}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-muted-foreground group-hover:text-ink group-focus:text-ink transition-colors line-clamp-1">
                        {sub.description}
                      </span>
                    </div>
                  </DropdownMenuItem>
                ))}
                <div className="pt-1 mt-1 border-t border-border/60">
                  <DropdownMenuItem
                    className="cursor-pointer justify-between rounded-xl p-2.5 text-xs font-bold text-primary hover:bg-primary/10 focus:bg-primary/10"
                    render={<Link href={item.href} />}
                  >
                    <span>View All {item.title}</span>
                    <ArrowRight className="size-3" />
                  </DropdownMenuItem>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          )
        }

        // Direct link item (Home, About)
        return (
          <Link
            key={item.title}
            href={item.href}
            className={cn(
              "shrink-0 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium outline-none transition-all min-[1441px]:px-3.5",
              "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 select-none",
              active
                ? "bg-primary text-white font-semibold shadow-xs"
                : "text-body hover:text-ink hover:bg-white/80"
            )}
            aria-current={active ? "page" : undefined}
          >
            {item.title}
          </Link>
        )
      })}
    </nav>
  )
}
