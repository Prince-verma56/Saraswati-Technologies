/**
 * Saraswati motion language. Every preset has its own character; durations and
 * easings are tuned so content starts moving as it enters the viewport and
 * settles before the reader reaches it.
 */
export const motionConfig = {
  easing: {
    smooth: "power3.out",
    mask: "expo.out",
    enter: "power4.out",
    wipe: "power4.inOut",
  },
  duration: {
    softReveal: 0.95,
    cardReveal: 0.8,
    imageReveal: 1.05,
    clipReveal: 1.25,
    lines: 1.1,
    wordReveal: 0.9,
    architectureReveal: 1,
    drawLine: 1.1,
    wordmark: 1.2,
    contentCrossfade: 0.3,
  },
  stagger: {
    /** Gap between targets that enter the viewport in the same frame. */
    queue: 0.09,
    lines: 0.085,
    words: 0.045,
    letters: 0.045,
    marks: 0.05,
  },
  viewport: {
    /** Reveal as soon as the element's top edge is 6 % inside the viewport. */
    /** Reveal once the element is clearly inside the viewport, so the motion is seen. */
    revealStart: "clamp(top 85%)",
    /** Above this scroll velocity (px/s) entrances jump to their end state. */
    fastScrollVelocity: 2600,
  },
} as const

export type MotionPreset =
  | "lines"
  | "textLineReveal"
  | "wordReveal"
  | "softReveal"
  | "staggerReveal"
  | "mediaReveal"
  | "clipReveal"
  | "diagonalReveal"
  | "architectureReveal"
  | "gentleParallax"
  | "drawLine"
  | "wordmark"
  | "contentCrossfade"
  | "cardRise"
  | "cardWipe"
  | "slideIn"
  | "wipeUp"
  | "popIn"
