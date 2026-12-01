export const motionConfig = {
  easing: {
    smooth: "power3.out",
    mask: "power3.out",
    enter: "power4.out",
  },
  duration: {
    softReveal: 0.54,
    imageReveal: 0.52,
    textLineReveal: 0.7,
    wordReveal: 0.64,
    architectureReveal: 0.72,
    staggerReveal: 0.5,
    contentCrossfade: 0.18,
  },
  stagger: {
    cards: 0.05,
    marks: 0.05,
  },
  distance: {
    softReveal: 12,
    textLineReveal: 14,
  },
  viewport: {
    revealStart: "top 90%",
  },
} as const

export type MotionPreset =
  | "softReveal"
  | "mediaReveal"
  | "textLineReveal"
  | "wordReveal"
  | "architectureReveal"
  | "staggerReveal"
  | "gentleParallax"
  | "contentCrossfade"
