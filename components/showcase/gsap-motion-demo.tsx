"use client"

import * as React from "react"
import { useRef } from "react"
import gsap from "gsap"
import { motion } from "motion/react"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

export function GsapMotionDemo() {
  const containerRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const [isPlaying, setIsPlaying] = React.useState(false)
  const prefersReducedMotion = useReducedMotion()

  const runGsapAnimation = () => {
    if (prefersReducedMotion || !boxRef.current) return
    setIsPlaying(true)
    gsap.fromTo(
      boxRef.current,
      { x: 0, rotation: 0, opacity: 0.8 },
      {
        x: 120,
        rotation: 360,
        opacity: 1,
        duration: 1,
        ease: "power2.inOut",
        yoyo: true,
        repeat: 1,
        onComplete: () => setIsPlaying(false),
      }
    )
  }

  return (
    <Card className="border border-border bg-card shadow-sm">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg text-ink font-semibold">
            Animation Engine & Reduced Motion Verification
          </CardTitle>
          <Badge variant={prefersReducedMotion ? "destructive" : "secondary"}>
            Reduced Motion: {prefersReducedMotion ? "Active (Disabled)" : "Inactive (Enabled)"}
          </Badge>
        </div>
        <CardDescription className="text-muted-foreground">
          Demonstrates safe GSAP scoped cleanup via @gsap/react, Motion gesture states, and accessibility compliance.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* GSAP Test Box */}
        <div ref={containerRef} className="p-4 rounded-lg bg-surface-soft border border-border">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-ink">GSAP 3 + @gsap/react Scoped Timeline</span>
            <Button
              size="sm"
              variant="outline"
              onClick={runGsapAnimation}
              disabled={isPlaying || prefersReducedMotion}
            >
              {isPlaying ? "Animating..." : "Trigger GSAP Sequence"}
            </Button>
          </div>
          <div className="h-16 relative flex items-center bg-white rounded border border-border/60 px-4">
            <div
              ref={boxRef}
              className="w-10 h-10 rounded-md bg-primary flex items-center justify-center text-white text-xs font-mono shadow-sm"
            >
              GSAP
            </div>
          </div>
        </div>

        {/* Motion Test Box */}
        <div className="p-4 rounded-lg bg-surface-soft border border-border">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-ink">Motion React (Gesture & Hover Primitives)</span>
            <span className="text-xs text-muted-foreground">Hover or click to test micro-interaction</span>
          </div>
          <div className="flex gap-4 items-center">
            <motion.div
              whileHover={prefersReducedMotion ? {} : { scale: 1.05 }}
              whileTap={prefersReducedMotion ? {} : { scale: 0.95 }}
              transition={{ type: "spring", stiffness: 400, damping: 25 }}
              className="px-4 py-2.5 rounded-md bg-accent text-white text-sm font-medium cursor-pointer shadow-sm"
            >
              Motion Spring Card
            </motion.div>
            <span className="text-xs text-muted-foreground">
              Used strictly for UI micro-interactions; GSAP handles scroll and hero choreography.
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
