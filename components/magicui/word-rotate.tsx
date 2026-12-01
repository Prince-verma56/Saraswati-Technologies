"use client"

import { useEffect, useState } from "react"
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type MotionProps,
} from "motion/react"

import { cn } from "@/lib/utils"

interface WordRotateProps {
  words: string[]
  duration?: number
  motionProps?: MotionProps
  className?: string
  ariaLabel?: string
}

export function WordRotate({
  words,
  duration = 3600,
  motionProps,
  className,
  ariaLabel,
}: WordRotateProps) {
  const [index, setIndex] = useState(0)
  const prefersReducedMotion = useReducedMotion()
  const safeWords = words.filter((word) => word.length > 0)
  const currentWord = safeWords[index % Math.max(safeWords.length, 1)] ?? ""
  const longestFirst = [...safeWords].sort((a, b) => b.length - a.length)
  const animationProps: MotionProps = motionProps ?? {
    initial: { opacity: 0, y: 8, filter: "blur(3px)" },
    animate: { opacity: 1, y: 0, filter: "blur(0px)" },
    exit: { opacity: 0, y: -6, filter: "blur(2px)" },
    transition: { duration: 0.32, ease: "easeOut" },
  }

  useEffect(() => {
    if (prefersReducedMotion || safeWords.length < 2) return

    const interval = window.setInterval(() => {
      setIndex((current) => (current + 1) % safeWords.length)
    }, duration)

    return () => window.clearInterval(interval)
  }, [duration, prefersReducedMotion, safeWords.length])

  if (!safeWords.length) return null

  return (
    <span
      className="relative inline-grid min-w-0 align-baseline"
      aria-label={ariaLabel ?? safeWords.join(" or ")}
      aria-live="off"
    >
      {longestFirst.map((word) => (
        <span
          key={`measure-${word}`}
          aria-hidden="true"
          className={cn("invisible col-start-1 row-start-1 whitespace-nowrap", className)}
        >
          {word}
        </span>
      ))}
      <AnimatePresence initial={false} mode="wait">
        <motion.span
          key={currentWord}
          aria-hidden="true"
          className={cn("col-start-1 row-start-1 whitespace-nowrap", className)}
          {...(prefersReducedMotion ? {} : animationProps)}
        >
          {currentWord}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}
