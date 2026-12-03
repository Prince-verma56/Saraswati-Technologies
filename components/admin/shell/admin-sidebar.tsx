"use client"

import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ExternalLink } from "lucide-react"
import { ADMIN_NAVIGATION, sectionForPath } from "@/lib/admin/navigation"
import { cn } from "@/lib/utils"
import { NAV_ICONS } from "./nav-icon"

export interface SidebarProps {
  /** Hrefs this administrator may see (computed on the server from permissions). */
  allowed: string[]
  badges: Record<string, number>
  onNavigate?: () => void
}

export function SidebarNav({ allowed, badges, onNavigate }: SidebarProps) {
  const pathname = usePathname()
  const active = sectionForPath(pathname)?.href
  const groups = ADMIN_NAVIGATION.map((group) => ({ ...group, items: group.items.filter((item) => allowed.includes(item.href)) })).filter((group) => group.items.length > 0)

  return (
    <nav aria-label="Admin" className="flex-1 overflow-y-auto px-3 pb-6">
      {groups.map((group) => (
        <div key={group.label} className="mt-5 first:mt-2">
          <p className="px-3 pb-1.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#8f9ab0]">{group.label}</p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = NAV_ICONS[item.icon]
              const isActive = active === item.href
              const badge = badges[item.href]
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "group relative flex h-9 items-center gap-3 rounded-lg px-3 text-[13.5px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                      isActive ? "bg-[linear-gradient(90deg,#eaf2ff_0%,#f2eeff_100%)] text-[#0f4fd1] shadow-[inset_0_0_0_1px_#dde8ff]" : "text-[#3d4763] hover:bg-[#f3f6fb] hover:text-ink"
                    )}
                  >
                    {isActive && <span aria-hidden="true" className="absolute inset-y-1.5 left-0 w-[3px] rounded-r-full bg-gradient-to-b from-primary to-brand-violet" />}
                    <Icon aria-hidden="true" className={cn("size-[17px] shrink-0", isActive ? "text-primary" : "text-[#8f9ab0] group-hover:text-[#5d6883]")} />
                    <span className="truncate">{item.label}</span>
                    {badge ? (
                      <span className="ml-auto rounded-full bg-primary px-1.5 py-px text-[10.5px] font-bold tabular-nums text-white" aria-label={`${badge} new`}>
                        {badge > 99 ? "99+" : badge}
                      </span>
                    ) : null}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

export function SidebarBrand() {
  return (
    <div className="flex h-[4.5rem] shrink-0 flex-col justify-center gap-1.5 border-b border-[#edf1f7] px-4">
      <Link href="/admin" className="inline-flex w-fit rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" aria-label="Admin dashboard">
        {/* Crops the artwork's transparent padding so the wordmark fills the width. */}
        <Image src="/logos/SaraswatiTechLogo.png" alt="Saraswati Technologies" width={2172} height={724} sizes="224px" className="h-7 w-[224px] object-cover object-center" priority />
      </Link>
      <span className="flex items-center gap-1.5 pl-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#5b56d6]">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-gradient-to-br from-primary to-brand-violet" />
        Admin Control Center
      </span>
    </div>
  )
}

export function SidebarFooter() {
  return (
    <div className="border-t border-[#edf1f7] p-3">
      <a
        href="/"
        target="_blank"
        rel="noopener noreferrer"
        className="group flex items-center gap-2.5 rounded-xl border border-[#e7ecf4] bg-[#f8fafd] px-3 py-2.5 transition-colors hover:border-primary/30 hover:bg-[#f3f7ff]"
      >
        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-white text-primary shadow-[0_1px_2px_rgba(17,26,58,0.08)] ring-1 ring-inset ring-[#e3e8f2]">
          <ExternalLink aria-hidden="true" className="size-3.5" />
        </span>
        <span className="min-w-0">
          <span className="block text-[12.5px] font-semibold text-ink">View public website</span>
          <span className="block text-[11px] text-muted-foreground">Opens in a new tab</span>
        </span>
      </a>
    </div>
  )
}

export function AdminSidebar(props: SidebarProps) {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[#e6ebf3] bg-white lg:flex">
      <SidebarBrand />
      <SidebarNav {...props} />
      <SidebarFooter />
    </aside>
  )
}
