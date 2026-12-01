import * as React from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ShoppingBag, ArrowRight } from "lucide-react"

export function CartEmpty() {
  return (
    <div className="p-12 sm:p-16 rounded-3xl bg-white border border-border/80 shadow-2xs text-center space-y-4 max-w-lg mx-auto">
      <div className="size-16 mx-auto rounded-full bg-surface-soft flex items-center justify-center text-muted-foreground">
        <ShoppingBag className="size-7" />
      </div>
      <div className="space-y-1">
        <h3 className="text-lg font-bold text-ink">Your System Bag is Empty</h3>
        <p className="text-xs text-muted-foreground max-w-sm mx-auto">
          You haven&apos;t added any SAP cloud servers or on-premises configurations to your cart. Explore our verified catalogue to configure systems.
        </p>
      </div>
      <Button
        size="lg"
        className="text-xs font-bold gap-2 h-11"
        render={<Link href="/products" />}
      >
        <span>Explore SAP Catalogue</span>
        <ArrowRight className="size-3.5" />
      </Button>
    </div>
  )
}
