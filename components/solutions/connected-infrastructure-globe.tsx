"use client"

import dynamic from "next/dynamic"
import { useCallback, useEffect, useRef, useState } from "react"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import type { GlobeArc, GlobePoint } from "@/components/ui/3d-globe"
import { cn } from "@/lib/utils"

/**
 * Verified locations only (brain/01-source-audit): the company's office address
 * in Sri Ganganagar, and the cities of clients quoted on this site.
 */
const HQ = { lat: 29.9038, lng: 73.8772 }
const POINTS: GlobePoint[] = [
  { ...HQ, primary: true },
  { lat: 19.076, lng: 72.8777 }, // Mumbai — Sun Metallics & Alloys
  { lat: 28.5355, lng: 77.391 }, // Noida — In2IT Technologies
  { lat: 51.5072, lng: -0.1276 }, // London — Enfogen Consulting
]
const ARCS: GlobeArc[] = POINTS.slice(1).map((point) => ({ from: HQ, to: { lat: point.lat, lng: point.lng } }))

/** Branded loading state shown until the textured globe has rendered. */
function GlobeLoader({ visible }: { visible: boolean }) {
  return (
    <div
      aria-hidden={!visible}
      className={cn(
        "pointer-events-none absolute inset-0 flex flex-col items-center justify-center transition-opacity duration-700",
        visible ? "opacity-100" : "opacity-0"
      )}
    >
      <div className="relative size-[62%]">
        <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_34%_28%,#ffffff,rgba(190,215,255,0.85)_45%,rgba(120,160,255,0.35)_75%)] shadow-[0_30px_70px_-30px_rgba(23,107,255,0.6)]" />
        <div className="absolute inset-[-6%] animate-spin rounded-full border-2 border-primary/15 border-t-primary [animation-duration:1.4s]" />
        <div className="absolute inset-[18%] rounded-full border border-white/80" />
      </div>
      <p className="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-primary" role={visible ? "status" : undefined}>
        Loading 3D infrastructure view
      </p>
    </div>
  )
}

const Globe3D = dynamic(
  () => import("@/components/ui/3d-globe").then((module) => module.Globe3D),
  { ssr: false, loading: () => null }
)

export function ConnectedInfrastructureGlobe() {
  const prefersReducedMotion = useReducedMotion()
  const containerRef = useRef<HTMLDivElement>(null)
  const [shouldLoad, setShouldLoad] = useState(false)
  const [isNearViewport, setIsNearViewport] = useState(false)
  const [ready, setReady] = useState(false)
  const handleReady = useCallback(() => setReady(true), [])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    if (typeof IntersectionObserver === "undefined") {
      const fallbackFrame = window.requestAnimationFrame(() => {
        setShouldLoad(true)
        setIsNearViewport(true)
      })
      return () => window.cancelAnimationFrame(fallbackFrame)
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return
        setIsNearViewport(entry.isIntersecting)
        if (entry.isIntersecting) setShouldLoad(true)
      },
      { rootMargin: "560px 0px" },
    )

    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={containerRef} className="relative size-full">
      <div className={cn("size-full transition-opacity duration-700", ready ? "opacity-100" : "opacity-0")} aria-hidden="true">
        {shouldLoad && (
          <Globe3D
            className="!h-full w-full"
            points={POINTS}
            arcs={ARCS}
            onReady={handleReady}
            paused={prefersReducedMotion || !isNearViewport}
            config={{
              radius: 2,
              globeColor: "#ffffff",
              textureUrl: "/globe/earth-blue-marble.webp",
              bumpMapUrl: "/globe/earth-topology.webp",
              // Faces South Asia, tilted so northern latitudes sit at the centre.
              initialRotation: { x: 0.42, y: 3.4 },
              showAtmosphere: true,
              atmosphereColor: "#9fd0ff",
              atmosphereIntensity: 0.55,
              atmosphereBlur: 2.2,
              bumpScale: 0.16,
              showWireframe: true,
              wireframeColor: "#8fb6ff",
              autoRotateSpeed: prefersReducedMotion || !isNearViewport ? 0 : 0.35,
              enableZoom: false,
              enablePan: false,
              enableRotate: true,
              rotateSpeed: 0.34,
              dampingFactor: 0.09,
              ambientIntensity: 1.6,
              pointLightIntensity: 2,
              emissiveIntensity: 0.45,
              backgroundColor: null,
            }}
          />
        )}
      </div>
      <GlobeLoader visible={!ready} />

      {/* Legend for the location points (verified places only). */}
      <div className="hero-glass absolute left-1/2 top-0 z-20 flex -translate-x-1/2 items-center gap-4 whitespace-nowrap rounded-full px-4 py-2 text-[11px] font-semibold text-ink">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-[#ff8a3d]" /> Sri Ganganagar office
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-primary" /> Client cities
        </span>
      </div>
    </div>
  )
}
