import type { ReactNode } from "react"
import GlassIcons from "@/components/GlassIcons"

type BrandGlassIconProps = {
  icon: ReactNode
  className?: string
  color?: string
  size?: number
}

/** Small CSS-rendered glass artwork for feature and capability cards. */
export function BrandGlassIcon({
  icon,
  className,
  color = "blue",
  size = 44,
}: BrandGlassIconProps) {
  return (
    <span className={className} aria-hidden="true">
      <GlassIcons
        items={[{ id: "feature", icon, label: "", color }]}
        size={size}
        gap={0}
        columns={1}
        roundness={0.32}
        bevel={0.8}
        frost={0.3}
        shine={0.82}
        tint="#ffffff"
        tintOpacity={0.56}
        iconColor="#123b9d"
        plate="tilt"
        tilt={24}
        spread={0.34}
        hover="lift"
        labels="none"
        intro
        theme="light"
        renderer="css"
      />
    </span>
  )
}
