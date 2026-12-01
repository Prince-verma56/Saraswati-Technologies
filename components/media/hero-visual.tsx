"use client"

import * as React from "react"
import Image from "next/image"

export interface HeroVisualProps {
  imageSrc?: string
}

export function HeroVisual({
  imageSrc = "/images/hero/futuristic-sap-cloud-infrastructure-hub.png",
}: HeroVisualProps) {
  const [currentSrc, setCurrentSrc] = React.useState(imageSrc)

  return (
    <div className="relative w-full">
      {/* Ambient SAP sign aura glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -z-10 w-[115%] h-[115%] bg-radial from-primary/15 via-accent/5 to-transparent blur-3xl pointer-events-none" />

      {/* Main Architectural Container */}
      <div className="hero-visual relative w-full rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl transition-transform duration-500 hover:scale-[1.005]">
        <div className="relative aspect-[16/10] sm:aspect-[16/9] lg:aspect-[1.65/1] w-full bg-gradient-to-br from-surface to-surface-soft">
          <Image
            src={currentSrc}
            alt="Futuristic enterprise SAP cloud architecture pavilion installation"
            fill
            priority
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 55vw, 750px"
            onError={() => setCurrentSrc("/images/hero/hero-architecture.webp")}
            className="object-cover object-center"
          />
          {/* Subtle reflection overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-ink/20 via-transparent to-transparent pointer-events-none" />
        </div>
      </div>
    </div>
  )
}
