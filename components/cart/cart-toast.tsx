"use client"

import * as React from "react"
import { toast } from "sonner"
import { Check } from "lucide-react"

interface CartToastProps {
  title: string
  /** The published configuration chosen, when the product publishes options. */
  configuration?: string
  quantity?: number
}

/**
 * Displays a refined, compact confirmation toast at the bottom-left of the viewport.
 * Avoids covering header navigation, the cart icon, or the right-side cart drawer.
 */
export function showCartToast({ title, configuration, quantity }: CartToastProps) {
  // Clear any existing active cart toast to prevent stacking during rapid clicks
  toast.dismiss("cart-success-toast")

  toast.custom(
    () => (
      <div
        className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-white/95 border border-border/80 shadow-elevated backdrop-blur-md text-ink select-none pointer-events-auto max-w-[340px] animate-in fade-in slide-in-from-bottom-2 duration-200"
        role="status"
        aria-live="polite"
      >
        <div className="size-5 rounded-full bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-600 shrink-0">
          <Check className="size-3 stroke-[3]" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-ink truncate leading-tight">
            {title} added to bag
          </p>
          {(configuration || quantity) && (
            <p className="text-[11px] text-muted-foreground truncate leading-tight mt-0.5">
              {configuration ?? ""}
              {configuration && quantity ? " • " : ""}
              {quantity ? `${quantity} instance${quantity > 1 ? "s" : ""}` : ""}
            </p>
          )}
        </div>
      </div>
    ),
    {
      id: "cart-success-toast",
      duration: 1800,
      position: "bottom-left",
    }
  )
}

