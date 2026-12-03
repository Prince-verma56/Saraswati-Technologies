import gsap from "gsap"

interface FlyToCartDrawerParams {
  /** The visible HTML element of the clicked product artwork */
  sourceElement: HTMLElement
  /** Unique cart line ID corresponding to data-cart-thumb-id in the drawer */
  targetLineId: string
  /** Image source URL to preview on the flying clone */
  imageSrc?: string
  /**
   * Called BEFORE the flight begins so the caller can mark the drawer thumbnail
   * as hidden (opacity-0).
   */
  onBeforeFlight?: () => void
  /**
   * Called once the clone has landed on the drawer thumbnail.
   * Use this to reveal the thumbnail and show the success toast.
   */
  onLand?: () => void
  /**
   * Backward-compatible callback fired when animation lands/completes.
   */
  onComplete?: () => void
}

/**
 * Checks whether the cart drawer SheetContent panel is in view AND its slide-in
 * transition has finished. Measuring the target while the panel is still
 * translating is what made the landing point drift.
 */
function isDrawerVisible(): boolean {
  const panel = document.querySelector('[data-slot="sheet-content"]') as HTMLElement | null
  if (!panel) return false
  const rect = panel.getBoundingClientRect()
  const inView = rect.width > 0 && rect.left < window.innerWidth && rect.right > 0
  if (!inView) return false
  const settling = typeof panel.getAnimations === "function" && panel.getAnimations().some((animation) => animation.playState === "running")
  return !settling
}

/**
 * Animates a product artwork clone along a smooth curved trajectory directly
 * into its corresponding thumbnail inside the open right-side cart drawer.
 *
 * The thumbnail starts hidden (opacity-0) so it does not awkwardly sit in the cart
 * before the flying image arrives. Upon arrival, the thumbnail is revealed with a
 * satisfying landing pulse.
 */
export function flyToCartDrawer({
  sourceElement,
  targetLineId,
  imageSrc,
  onBeforeFlight,
  onLand,
  onComplete,
}: FlyToCartDrawerParams) {
  const finishCallbacks = () => {
    onLand?.()
    onComplete?.()
  }

  if (typeof window === "undefined" || typeof document === "undefined") {
    onBeforeFlight?.()
    finishCallbacks()
    return
  }

  // Respect prefers-reduced-motion
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    onBeforeFlight?.()
    finishCallbacks()
    return
  }

  // Clean up lingering clones from rapid consecutive clicks
  document.querySelectorAll(".fly-to-cart-clone").forEach((el) => el.remove())

  const sourceRect = sourceElement.getBoundingClientRect()
  if (sourceRect.width === 0 || sourceRect.height === 0) {
    onBeforeFlight?.()
    finishCallbacks()
    return
  }

  // Size the initial clone proportionally to the source artwork
  const cloneWidth = Math.min(Math.max(sourceRect.width * 0.85, 80), 180)
  const cloneHeight = Math.min(Math.max(sourceRect.height * 0.85, 60), 140)
  const initialLeft = sourceRect.left + (sourceRect.width - cloneWidth) / 2
  const initialTop = sourceRect.top + (sourceRect.height - cloneHeight) / 2

  // Create a fixed-position clone that flies across the screen
  const clone = document.createElement("div")
  clone.className =
    "fly-to-cart-clone pointer-events-none fixed z-[9999] overflow-hidden rounded-2xl shadow-elevated bg-white/95 border border-primary/20 backdrop-blur-md p-2 flex items-center justify-center select-none"
  clone.style.left = `${initialLeft}px`
  clone.style.top = `${initialTop}px`
  clone.style.width = `${cloneWidth}px`
  clone.style.height = `${cloneHeight}px`
  clone.style.willChange = "transform, opacity, border-radius"

  if (imageSrc) {
    const img = document.createElement("img")
    img.src = imageSrc
    img.alt = ""
    img.style.width = "100%"
    img.style.height = "100%"
    img.style.objectFit = "contain"
    clone.appendChild(img)
  }

  document.body.appendChild(clone)

  // Notify caller to hide the target thumbnail immediately
  onBeforeFlight?.()

  const startCX = initialLeft + cloneWidth / 2
  const startCY = initialTop + cloneHeight / 2

  // Phase 1 — release: a soft halo pulses out of the card as the product lifts,
  // tilts and gains depth while the drawer slides in.
  const halo = document.createElement("div")
  halo.className = "fly-to-cart-clone pointer-events-none fixed z-[9998] rounded-full"
  Object.assign(halo.style, {
    left: `${startCX - 44}px`,
    top: `${startCY - 44}px`,
    width: "88px",
    height: "88px",
    border: "2px solid rgba(23, 107, 255, 0.45)",
    background: "radial-gradient(closest-side, rgba(23, 107, 255, 0.16), transparent)",
  })
  document.body.appendChild(halo)
  gsap.fromTo(halo, { scale: 0.4, opacity: 0.9 }, { scale: 2.3, opacity: 0, duration: 0.65, ease: "power2.out", onComplete: () => halo.remove() })

  gsap.to(clone, {
    scale: 1.12,
    y: -16,
    rotation: -4,
    boxShadow: "0 26px 48px -18px rgba(23, 107, 255, 0.5)",
    duration: 0.24,
    ease: "power2.out",
  })

  // Phase 2: Poll for the drawer to be visible, then lock onto the target thumbnail
  const pollStart = Date.now()
  const maxWait = 950 // ms

  const attemptFlight = () => {
    // Wait for drawer slide-in transition to complete
    if (!isDrawerVisible()) {
      if (Date.now() - pollStart < maxWait) {
        requestAnimationFrame(attemptFlight)
      } else {
        gsap.to(clone, {
          scale: 0.3,
          opacity: 0,
          duration: 0.28,
          ease: "power2.in",
          onComplete: () => {
            clone.remove()
            finishCallbacks()
          },
        })
      }
      return
    }

    // Find the specific item thumbnail
    const targetThumb =
      (document.querySelector(`[data-cart-thumb-id="${targetLineId}"]`) as HTMLElement | null) ||
      (document.querySelector('[data-slot="sheet-content"] [data-cart-thumb-id]') as HTMLElement | null)

    if (!targetThumb) {
      if (Date.now() - pollStart < maxWait) {
        requestAnimationFrame(attemptFlight)
      } else {
        // Fallback: fade toward the right edge
        gsap.to(clone, {
          x: window.innerWidth - initialLeft - cloneWidth * 0.5,
          scale: 0.3,
          opacity: 0,
          duration: 0.3,
          ease: "power2.in",
          onComplete: () => {
            clone.remove()
            finishCallbacks()
          },
        })
      }
      return
    }

    // Explicitly guarantee thumbnail is invisible while clone is airborne
    targetThumb.style.opacity = "0"

    // Scroll the item into view inside the drawer without scrolling the background page
    targetThumb.scrollIntoView({ block: "nearest", behavior: "instant" })

    // One rAF to let layout settle after scrollIntoView
    requestAnimationFrame(() => {
      const initialRect = targetThumb.getBoundingClientRect()

      if (initialRect.width === 0 || initialRect.left >= window.innerWidth) {
        if (Date.now() - pollStart < maxWait) requestAnimationFrame(attemptFlight)
        return
      }

      // Stop the release lift wherever it is, then fly from there.
      gsap.killTweensOf(clone)
      // Where the lift left the clone (its transform is relative to the start box).
      const fromX = Number(gsap.getProperty(clone, "x")) || 0
      const fromY = Number(gsap.getProperty(clone, "y")) || 0
      const fromScale = Number(gsap.getProperty(clone, "scale")) || 1
      // Arc height is fixed from the first measurement so the curve keeps its shape.
      const arcLift = Math.min(180, Math.max(90, Math.abs(initialRect.left + initialRect.width / 2 - startCX - fromX) * 0.28))

      /**
       * The landing target is re-measured on every frame: the drawer list can
       * still reflow (new line rendering, quantity badge, scroll) after take-off,
       * so the arc's end point follows the thumbnail and always lands on it.
       */
      let target = initialRect
      const measureTarget = () => {
        const rect = targetThumb.getBoundingClientRect()
        if (rect.width > 0 && rect.height > 0) target = rect
        const toX = target.left + target.width / 2 - startCX
        const toY = target.top + target.height / 2 - startCY
        // Fit inside the thumbnail on both axes (the clone keeps its aspect ratio).
        const scale = Math.max(Math.min(target.width / cloneWidth, target.height / cloneHeight), 0.18)
        return { toX, toY, scale }
      }
      const pointAt = (t: number, end: { toX: number; toY: number }) => {
        const u = Math.max(0, Math.min(1, t))
        // Control point above both ends: the product arcs up and over into the bag.
        const ctrlX = fromX + (end.toX - fromX) * 0.45
        const ctrlY = Math.min(fromY, end.toY) - arcLift
        const a = (1 - u) * (1 - u)
        const b = 2 * (1 - u) * u
        const c = u * u
        return { x: a * fromX + b * ctrlX + c * end.toX, y: a * fromY + b * ctrlY + c * end.toY, u }
      }

      // Two faint ghosts trail the product along the same arc (a light comet tail).
      const ghosts = [0.32, 0.16].map((opacity) => {
        const ghost = clone.cloneNode(true) as HTMLElement
        ghost.style.boxShadow = "none"
        ghost.style.opacity = String(opacity)
        document.body.insertBefore(ghost, clone)
        gsap.set(ghost, { x: fromX, y: fromY, scale: fromScale * 0.92, rotation: -4 })
        return ghost
      })

      const progress = { t: 0 }
      gsap.to(progress, {
        t: 1,
        duration: 0.78,
        ease: "power2.inOut",
        onUpdate: () => {
          const end = measureTarget()
          const head = pointAt(progress.t, end)
          // At the final frame the clone sits exactly on the thumbnail's current centre.
          const scale = fromScale + (end.scale - fromScale) * Math.pow(head.u, 1.6)
          // Tilt follows the arc: leans into the climb, levels out on arrival.
          const rotation = -4 + 12 * Math.sin(Math.PI * head.u) * (1 - head.u)
          gsap.set(clone, { x: head.x, y: head.y, scale, rotation, borderRadius: `${16 - 4 * head.u}px` })
          ghosts.forEach((ghost, index) => {
            const tail = pointAt(progress.t - 0.07 * (index + 1), end)
            const tailScale = fromScale + (end.scale - fromScale) * Math.pow(tail.u, 1.6)
            gsap.set(ghost, { x: tail.x, y: tail.y, scale: tailScale * 0.92, rotation })
          })
        },
        onComplete: () => {
          clone.remove()
          ghosts.forEach((ghost) => ghost.remove())

          // Landing: a ring bursts from the thumbnail's final position as it pops into place.
          measureTarget()
          const targetCX = target.left + target.width / 2
          const targetCY = target.top + target.height / 2
          const burst = document.createElement("div")
          burst.className = "fly-to-cart-clone pointer-events-none fixed z-[9999] rounded-full"
          const size = Math.max(target.width, target.height) + 12
          Object.assign(burst.style, {
            left: `${targetCX - size / 2}px`,
            top: `${targetCY - size / 2}px`,
            width: `${size}px`,
            height: `${size}px`,
            border: "2px solid rgba(23, 107, 255, 0.55)",
          })
          document.body.appendChild(burst)
          gsap.fromTo(burst, { scale: 0.7, opacity: 1 }, { scale: 1.9, opacity: 0, duration: 0.55, ease: "power2.out", onComplete: () => burst.remove() })

          // Reveal the real thumbnail with a landing micro-bounce & subtle pulse
          targetThumb.style.opacity = "1"
          gsap.set(targetThumb, { opacity: 1 })
          gsap.fromTo(
            targetThumb,
            { scale: 1.22, boxShadow: "0 0 0 4px rgba(23, 107, 255, 0.45)" },
            { scale: 1, boxShadow: "0 0 0 0px rgba(23, 107, 255, 0)", duration: 0.42, ease: "back.out(2.2)" }
          )

          finishCallbacks()
        },
      })
    })
  }

  // Give the drawer ~220ms head-start to translate into viewport
  setTimeout(attemptFlight, 220)
}
