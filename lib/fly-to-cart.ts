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
 * Checks whether the cart drawer SheetContent panel is fully translated into view.
 */
function isDrawerVisible(): boolean {
  const panel = document.querySelector('[data-slot="sheet-content"]') as HTMLElement | null
  if (!panel) return false
  const rect = panel.getBoundingClientRect()
  return rect.width > 0 && rect.left < window.innerWidth && rect.right > 0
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

  // Phase 1: Subtle lift while the drawer slides in (first 180ms)
  gsap.to(clone, {
    scale: 1.08,
    y: -10,
    rotation: -1.5,
    duration: 0.18,
    ease: "power1.out",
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
      const targetRect = targetThumb.getBoundingClientRect()

      if (targetRect.width === 0 || targetRect.left >= window.innerWidth) {
        if (Date.now() - pollStart < maxWait) requestAnimationFrame(attemptFlight)
        return
      }

      const startCX = initialLeft + cloneWidth / 2
      const startCY = initialTop + cloneHeight / 2
      const targetCX = targetRect.left + targetRect.width / 2
      const targetCY = targetRect.top + targetRect.height / 2

      const deltaX = targetCX - startCX
      const deltaY = targetCY - startCY
      const targetScale = Math.max(targetRect.width / cloneWidth, 0.18)

      // Fly the clone smoothly into the drawer thumbnail
      gsap.to(clone, {
        x: deltaX,
        y: deltaY,
        scale: targetScale,
        rotation: 0,
        borderRadius: "12px",
        duration: 0.48,
        ease: "power2.inOut",
        onComplete: () => {
          clone.remove()

          // Reveal the real thumbnail with a landing micro-bounce & subtle pulse
          targetThumb.style.opacity = "1"
          gsap.set(targetThumb, { opacity: 1 })
          gsap.fromTo(
            targetThumb,
            { scale: 1.18, boxShadow: "0 0 0 4px rgba(23, 107, 255, 0.45)" },
            { scale: 1, boxShadow: "0 0 0 0px rgba(23, 107, 255, 0)", duration: 0.32, ease: "back.out(2.5)" }
          )

          finishCallbacks()
        },
      })
    })
  }

  // Give the drawer ~220ms head-start to translate into viewport
  setTimeout(attemptFlight, 220)
}
