"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useCommerce } from "@/components/providers/commerce-provider"
import { cn } from "@/lib/utils"
import {
  User,
  Heart,
  Package,
  AlertCircle,
} from "lucide-react"

export function AccountNav() {
  const pathname = usePathname()
  const { favorites } = useCommerce()

  const tabs = [
    {
      label: "Account Overview",
      href: "/account",
      icon: User,
      active: pathname === "/account",
    },
    {
      label: "Saved Systems",
      href: "/account/favorites",
      icon: Heart,
      count: favorites.length,
      active: pathname === "/account/favorites",
    },
    {
      label: "Orders & Systems",
      href: "/account/orders",
      icon: Package,
      active: pathname === "/account/orders",
    },
  ]

  return (
    <div className="space-y-4">
      {/* Prototype Status Alert */}
      <div className="p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/25 flex items-start gap-2.5 text-xs text-blue-950">
        <AlertCircle className="size-4 text-blue-700 shrink-0 mt-0.5" />
        <div className="space-y-0.5 leading-snug">
          <p className="font-bold">Customer Portal UI Prototype</p>
          <p className="text-[11px] text-blue-900/80">
            This dashboard demonstrates customer-facing server credential management, provisioning status, and favorites. Production authentication is deferred to the backend programme.
          </p>
        </div>
      </div>

      {/* Horizontal Tab Navigation */}
      <div className="flex items-center gap-2 border-b border-border/80 pb-3 overflow-x-auto no-scrollbar">
        {tabs.map((tab) => {
          const Icon = tab.icon
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0",
                tab.active
                  ? "bg-primary text-white shadow-2xs"
                  : "bg-surface hover:bg-surface-soft text-ink border border-border/70"
              )}
            >
              <Icon className="size-3.5" />
              <span>{tab.label}</span>
              {typeof tab.count === "number" && tab.count > 0 && (
                <span
                  className={cn(
                    "size-4 rounded-full text-[10px] flex items-center justify-center font-bold",
                    tab.active ? "bg-white text-primary" : "bg-primary text-white"
                  )}
                >
                  {tab.count}
                </span>
              )}
            </Link>
          )
        })}
      </div>
    </div>
  )
}
