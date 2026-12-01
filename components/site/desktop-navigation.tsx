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

  const isItemActive = (item: NavItem) => {
    if (item.href === "/") {
      return pathname === "/"
    }
    return pathname.startsWith(item.href)
  }

  return (
    <nav
      className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-soft/60 border border-border/70 shadow-xs"
      aria-label="Main Navigation"
    >
      {MAIN_NAVIGATION.map((item) => {
        const active = isItemActive(item)

        // Item with dropdown submenu
        if (item.children && item.children.length > 0) {
          return (
            <DropdownMenu key={item.title}>
              <DropdownMenuTrigger
                data-hero-nav-item
                className={cn(
                  "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all outline-none",
                  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 select-none",
                  active
                    ? "text-primary font-semibold bg-primary/10"
                    : "text-body hover:text-ink hover:bg-white/80"
                )}
                aria-label={`${item.title} submenu`}
              >
                <span>{item.title}</span>
                <ChevronDown className="size-3 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
              </DropdownMenuTrigger>

              <DropdownMenuContent
                align="start"
                sideOffset={8}
                className="w-72 p-2 rounded-xl bg-card border border-border shadow-lg"
              >
                <div className="px-2 py-1 mb-1 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  {item.title} Directory
                </div>
                {item.children.map((sub) => (
                  <DropdownMenuItem
                    key={sub.title}
                    className="p-2.5 rounded-lg cursor-pointer hover:bg-surface-soft focus:bg-surface-soft transition-colors group"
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
                    className="p-2 rounded-lg text-xs font-semibold text-primary hover:bg-primary/10 focus:bg-primary/10 justify-between cursor-pointer"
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
            data-hero-nav-item
            href={item.href}
            className={cn(
              "px-3.5 py-1.5 rounded-full text-xs font-medium transition-all outline-none",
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
