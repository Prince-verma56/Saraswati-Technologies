/**
 * Horizontal frame shared by the homepage hero copy and the featured showcase
 * directly below it, so both align with the global header at every breakpoint.
 */
export const HOME_FRAME_CLASS =
  "mx-auto w-full max-w-[1680px] px-5 sm:px-8 md:px-10 lg:px-14 xl:px-16 2xl:px-20"

/**
 * Fired by the hero entrance when the platforms dock should appear, so the dock's
 * own logo reveal plays as part of one sequence: hero → curve → dock → showcase.
 */
export const HERO_DOCK_EVENT = "saraswati:hero-dock"
