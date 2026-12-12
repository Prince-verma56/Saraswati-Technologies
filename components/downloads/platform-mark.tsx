import { cn } from "@/lib/utils"
import type { DownloadPlatform } from "@/lib/downloads/format"

/**
 * The operating-system marks.
 *
 * Each platform gets the mark people recognise it by, drawn as inline SVG so
 * it stays crisp at any size and carries no network request — a download page
 * that renders its platform badges after everything else has settled reads as
 * slow in exactly the moment it should read as solid.
 *
 * These are identification marks on a tile whose colour belongs to the site's
 * own palette, not decorative icons standing in for artwork. Each one is
 * `aria-hidden`: the platform is already stated in words beside it, and a
 * screen reader announcing "Windows logo, Windows" twice is noise.
 */

const TILES: Record<DownloadPlatform, { tile: string; glow: string; label: string }> = {
  windows: {
    tile: "bg-[linear-gradient(145deg,#0a6fd6_0%,#1583e8_55%,#39a7f5_100%)]",
    glow: "shadow-[0_14px_30px_-16px_rgba(10,111,214,0.75)]",
    label: "Windows",
  },
  macos: {
    tile: "bg-[linear-gradient(145deg,#1b2338_0%,#303a52_55%,#4a5570_100%)]",
    glow: "shadow-[0_14px_30px_-16px_rgba(27,35,56,0.7)]",
    label: "macOS",
  },
  linux: {
    tile: "bg-[linear-gradient(145deg,#b45309_0%,#d97706_55%,#f59e0b_100%)]",
    glow: "shadow-[0_14px_30px_-16px_rgba(180,83,9,0.7)]",
    label: "Linux",
  },
  cross_platform: {
    tile: "bg-[linear-gradient(145deg,#4c2fb8_0%,#6d4ae0_55%,#8b6bf5_100%)]",
    glow: "shadow-[0_14px_30px_-16px_rgba(76,47,184,0.7)]",
    label: "Cross-platform",
  },
}

function Glyph({ platform }: { platform: DownloadPlatform }) {
  switch (platform) {
    case "windows":
      // The four-pane flag, in perspective: two short columns on the left,
      // two taller on the right, as the mark has been drawn since Windows 8.
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className="size-[55%]" aria-hidden="true">
          <path d="M2.4 5.2 10.2 4.1v7.4H2.4V5.2Zm0 13.6 7.8 1.1v-7.3H2.4v6.2Zm9.1 1.3L22 21.6V12.6H11.5v7.5Zm0-16.2v7.6H22V2.4L11.5 3.9Z" />
        </svg>
      )
    case "macos":
      // The Apple mark: the bitten apple with its leaf.
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className="size-[58%]" aria-hidden="true">
          <path d="M16.37 12.64c-.03-2.65 2.17-3.92 2.26-3.98-1.23-1.8-3.15-2.05-3.83-2.08-1.63-.17-3.18.96-4.01.96-.82 0-2.1-.94-3.46-.91-1.78.03-3.42 1.03-4.34 2.62-1.85 3.21-.47 7.96 1.33 10.56.88 1.27 1.93 2.7 3.3 2.65 1.32-.05 1.82-.86 3.42-.86 1.59 0 2.05.86 3.44.83 1.42-.02 2.32-1.3 3.19-2.58.6-.88.99-1.78 1.3-2.76-2.84-1.08-2.6-4.4-2.6-4.45ZM13.9 4.9c.73-.88 1.22-2.11 1.08-3.33-1.05.04-2.32.7-3.07 1.58-.67.78-1.26 2.03-1.1 3.22 1.17.09 2.36-.59 3.09-1.47Z" />
        </svg>
      )
    case "linux":
      // A penguin, reduced to the silhouette that reads at 24 pixels.
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className="size-[55%]" aria-hidden="true">
          <path d="M12 1.8c-2.5 0-4 1.9-4 4.4 0 1.3.1 2.3-.3 3.2-.5 1.2-1.6 2.3-2.3 3.9-.6 1.3-.5 2.6.1 3.2.4.4.3 1-.1 1.9-.3.7-.2 1.4.4 1.8.7.4 1.8.2 2.9.6 1.1.4 1.4 1.4 3.3 1.4s2.2-1 3.3-1.4c1.1-.4 2.2-.2 2.9-.6.6-.4.7-1.1.4-1.8-.4-.9-.5-1.5-.1-1.9.6-.6.7-1.9.1-3.2-.7-1.6-1.8-2.7-2.3-3.9-.4-.9-.3-1.9-.3-3.2 0-2.5-1.5-4.4-4-4.4Zm-1.6 3.1c.5 0 .9.5.9 1.2s-.4 1.2-.9 1.2-.9-.5-.9-1.2.4-1.2.9-1.2Zm3.2 0c.5 0 .9.5.9 1.2s-.4 1.2-.9 1.2-.9-.5-.9-1.2.4-1.2.9-1.2Zm-1.6 2.8c1 0 2.1.6 2.1 1.1 0 .5-1.1 1.3-2.1 1.3s-2.1-.8-2.1-1.3c0-.5 1.1-1.1 2.1-1.1Z" />
        </svg>
      )
    default:
      // Three stacked planes: one package, several machines.
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-[52%]" aria-hidden="true">
          <path d="M12 2.6 21 7l-9 4.4L3 7l9-4.4Z" />
          <path d="M3 12l9 4.4L21 12" />
          <path d="M3 17l9 4.4L21 17" />
        </svg>
      )
  }
}

export function PlatformMark({ platform, className, size = "md" }: { platform: DownloadPlatform; className?: string; size?: "sm" | "md" | "lg" }) {
  const tile = TILES[platform]
  const dimensions = size === "lg" ? "size-16 rounded-[1.25rem]" : size === "sm" ? "size-9 rounded-xl" : "size-12 rounded-2xl"
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center text-white ring-1 ring-inset ring-white/25",
        dimensions,
        tile.tile,
        tile.glow,
        className
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-1/2 rounded-t-[inherit] bg-gradient-to-b from-white/25 to-transparent"
      />
      <Glyph platform={platform} />
    </span>
  )
}
