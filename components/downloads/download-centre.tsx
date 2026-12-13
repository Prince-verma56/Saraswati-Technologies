"use client"

import * as React from "react"
import { PackageSearch, Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getTracker } from "@/lib/analytics/tracker"
import { PLATFORM_LABELS, type DownloadPlatform } from "@/lib/downloads/format"
import type { ResolvedImage } from "@/lib/content/media"
import { cn } from "@/lib/utils"
import { DownloadDialog, type DownloadDialogPackage } from "./download-dialog"
import { GuideCard, type GuideCardItem } from "./guide-card"
import { PackageCard, type PackageCardItem } from "./package-card"
import { PlatformMark } from "./platform-mark"
import { useDownloadEntitlement } from "./use-entitlement"

/**
 * The browsing layer: search, filters and the two catalogues.
 *
 * ## Why the filtering happens here and not in the URL
 *
 * The whole catalogue is a handful of rows, and it is already in the page —
 * sending a request to narrow a list of six things would be slower than not
 * doing it, and would cost the page its prerendered shell. The filters are
 * local state over data the server rendered.
 *
 * ## Why a category only exists when it holds something
 *
 * The filter row is built from the resources present, not from the full
 * taxonomy. A page offering to filter by "Troubleshooting" and then showing
 * nothing teaches a visitor that the filters are decoration.
 */

export interface DownloadCentreProps {
  packages: PackageCardItem[]
  guides: GuideCardItem[]
  /**
   * Rendered between the packages and the guides. A slot rather than data,
   * because what goes here is decided by the page (which guide leads) and
   * built on the server — this component only owns where it lands.
   */
  guideBand?: React.ReactNode
  icons: Record<string, ResolvedImage>
  /** Categories that currently hold at least one published resource. */
  categories: { key: string; label: string }[]
  folderUrl: string
  /** Platform guessed from the request's user agent. Used to order, never to hide. */
  suggestedPlatform: DownloadPlatform | null
}

type PlatformFilter = DownloadPlatform | "all"

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-all duration-200",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        active
          ? "border-primary bg-primary text-primary-foreground shadow-[0_8px_18px_-10px_rgba(23,107,255,0.8)]"
          : "border-border/80 bg-white text-ink hover:border-primary/40 hover:bg-brand-mist"
      )}
    >
      {children}
    </button>
  )
}

export function DownloadCentre({ packages, guides, guideBand, icons, categories, folderUrl, suggestedPlatform }: DownloadCentreProps) {
  const [query, setQuery] = React.useState("")
  const [platform, setPlatform] = React.useState<PlatformFilter>("all")
  const [category, setCategory] = React.useState<string>("all")
  const [selected, setSelected] = React.useState<DownloadDialogPackage | null>(null)
  const [dialogOpen, setDialogOpen] = React.useState(false)
  // One per Download press. The dialog keys its body on this, so every
  // opening starts fresh without the close itself remounting anything.
  const [requestId, setRequestId] = React.useState(0)

  // Asked only when the page actually holds something restricted.
  const hasRestricted = React.useMemo(
    () => packages.some((item) => item.restricted) || guides.some((item) => item.restricted),
    [packages, guides]
  )
  const entitlement = useDownloadEntitlement(hasRestricted)
  const entitled = hasRestricted ? (entitlement ? entitlement.entitled : null) : true

  const platforms = React.useMemo(() => {
    const order: DownloadPlatform[] = ["windows", "macos", "linux", "cross_platform"]
    const present = new Set(packages.map((item) => item.platform))
    return order.filter((value) => present.has(value))
  }, [packages])

  /**
   * The visitor's own operating system first.
   *
   * Only an ordering, never a filter: somebody downloading the Mac package
   * from an office PC is an ordinary thing to do, and a page that hid it
   * would be confidently wrong.
   */
  const orderedPackages = React.useMemo(() => {
    if (!suggestedPlatform) return packages
    return [...packages].sort((a, b) => Number(b.platform === suggestedPlatform) - Number(a.platform === suggestedPlatform))
  }, [packages, suggestedPlatform])

  const term = query.trim().toLowerCase()
  const matches = (haystack: string[]) => term === "" || haystack.some((value) => value.toLowerCase().includes(term))

  const visiblePackages = orderedPackages.filter(
    (item) =>
      (platform === "all" || item.platform === platform) &&
      (category === "all" || item.categoryKey === category) &&
      matches([item.name, item.summary, item.fileName, item.fileFormat, PLATFORM_LABELS[item.platform], item.categoryLabel])
  )

  const visibleGuides = guides.filter(
    (item) =>
      (platform === "all" || item.platforms.length === 0 || item.platforms.includes(platform)) &&
      (category === "all" || item.categoryKey === category) &&
      matches([item.title, item.description, item.fileName, item.categoryLabel])
  )

  const filtered = term !== "" || platform !== "all" || category !== "all"
  const clear = () => {
    setQuery("")
    setPlatform("all")
    setCategory("all")
  }

  const onDownload = (item: PackageCardItem) => {
    getTracker().trackDownload("download_request", {
      id: `downloads.package.${item.slug}.request`,
      label: item.name,
      properties: { resource: item.slug, platform: item.platform, category: item.categoryKey },
    })
    setSelected({
      slug: item.slug,
      name: item.name,
      platform: item.platform,
      version: item.version,
      fileFormat: item.fileFormat,
      fileName: item.fileName,
      fileSizeBytes: item.fileSizeBytes,
      downloadUrl: item.downloadUrl,
      viewUrl: item.viewUrl,
      folderUrl,
      categoryKey: item.categoryKey,
      restricted: item.restricted,
      guideHref: item.guideHref,
    })
    setRequestId((current) => current + 1)
    setDialogOpen(true)
  }

  return (
    <>
      {/* ── Controls ───────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <label className="relative block w-full lg:max-w-sm">
            <span className="sr-only">Search downloads and guides</span>
            <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search packages and guides"
              className="h-11 w-full rounded-full border border-border/80 bg-white pl-10 pr-10 text-sm text-ink shadow-[var(--shadow-soft)] outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground hover:border-primary/30 focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15"
            />
            {query !== "" && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-3 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-brand-mist hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
              >
                <X aria-hidden="true" className="size-3.5" />
                <span className="sr-only">Clear search</span>
              </button>
            )}
          </label>

          {platforms.length > 1 && (
            <div role="group" aria-label="Filter by operating system" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:mx-0 lg:px-0 lg:pb-0">
              <FilterChip active={platform === "all"} onClick={() => setPlatform("all")}>
                All systems
              </FilterChip>
              {platforms.map((value) => (
                <FilterChip key={value} active={platform === value} onClick={() => setPlatform(value)}>
                  <PlatformMark platform={value} size="sm" className="!size-4 !rounded-[0.3rem] !shadow-none !ring-0" />
                  {PLATFORM_LABELS[value]}
                </FilterChip>
              ))}
            </div>
          )}
        </div>

        {categories.length > 1 && (
          <div role="group" aria-label="Filter by category" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            <FilterChip active={category === "all"} onClick={() => setCategory("all")}>
              All resources
            </FilterChip>
            {categories.map((entry) => (
              <FilterChip key={entry.key} active={category === entry.key} onClick={() => setCategory(entry.key)}>
                {entry.label}
              </FilterChip>
            ))}
          </div>
        )}
      </div>

      {/* ── Packages ───────────────────────────────────────────────────── */}
      <section id="packages" aria-labelledby="packages-heading" className="mt-10 scroll-mt-28">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="packages-heading" className="text-[1.375rem] font-bold tracking-[-0.025em] text-ink sm:text-[1.5rem]">
            Software packages
          </h2>
          <p className="text-[13px] text-muted-foreground">
            {visiblePackages.length} of {packages.length} shown
          </p>
        </div>

        {visiblePackages.length > 0 ? (
          <div data-motion="staggerReveal" className="mt-5 grid gap-5 xl:grid-cols-2">
            {visiblePackages.map((item) => (
              <PackageCard
                key={item.slug}
                item={item}
                icon={item.iconImageId ? icons[item.iconImageId] : undefined}
                entitled={entitled}
                onDownload={onDownload}
              />
            ))}
          </div>
        ) : (
          <Empty
            title={packages.length === 0 ? "No software packages published yet" : "Nothing matches these filters"}
            description={
              packages.length === 0
                ? "Published packages appear here as soon as they are released."
                : "Try a different search term, or clear the filters to see everything."
            }
            onClear={filtered ? clear : undefined}
          />
        )}
      </section>

      {guideBand}

      {/* ── Guides ─────────────────────────────────────────────────────── */}
      {guides.length > 0 && (
        <section id="guides" aria-labelledby="guides-heading" className="mt-14 scroll-mt-28">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="guides-heading" className="text-[1.375rem] font-bold tracking-[-0.025em] text-ink sm:text-[1.5rem]">
              Installation &amp; setup documentation
            </h2>
            <p className="text-[13px] text-muted-foreground">
              {visibleGuides.length} of {guides.length} shown
            </p>
          </div>

          {visibleGuides.length > 0 ? (
            <div data-motion="staggerReveal" className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {visibleGuides.map((item) => (
                <GuideCard key={item.slug} item={item} entitled={entitled} />
              ))}
            </div>
          ) : (
            <Empty title="No guides match these filters" description="Clear the filters to see every published document." onClear={clear} />
          )}
        </section>
      )}

      <DownloadDialog item={selected} requestId={requestId} open={dialogOpen} onOpenChange={setDialogOpen} />
    </>
  )
}

function Empty({ title, description, onClear }: { title: string; description: string; onClear?: () => void }) {
  return (
    <div className="mt-5 flex flex-col items-center justify-center rounded-[1.75rem] border border-dashed border-border bg-white/60 px-6 py-14 text-center">
      <span
        aria-hidden="true"
        className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-[linear-gradient(140deg,#eef3ff,#f3eeff)] text-primary ring-1 ring-inset ring-[#e2e9ff]"
      >
        <PackageSearch className="size-5" />
      </span>
      <p className="text-[15px] font-semibold text-ink">{title}</p>
      <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">{description}</p>
      {onClear && (
        <Button variant="outline" size="sm" className="mt-5" onClick={onClear}>
          Clear filters
        </Button>
      )}
    </div>
  )
}
