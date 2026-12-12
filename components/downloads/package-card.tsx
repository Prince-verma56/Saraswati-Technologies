"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { BookOpen, Download, ExternalLink, Lock, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { track } from "@/lib/analytics/attributes"
import { getTracker } from "@/lib/analytics/tracker"
import {
  formatFileSize,
  formatResourceDate,
  PLATFORM_LABELS,
  type DownloadPlatform,
} from "@/lib/downloads/format"
import type { ResolvedImage } from "@/lib/content/media"
import { cn } from "@/lib/utils"
import { PlatformMark } from "./platform-mark"

/**
 * One package, as a card.
 *
 * Every line of metadata is conditional. A package with no stated version has
 * no version row — not "Version: —", and certainly not an invented number.
 * The card shows what the business has verified and is silent about the rest,
 * which is the only way a specification table stays worth reading.
 */

export interface PackageCardItem {
  slug: string
  name: string
  summary: string
  platform: DownloadPlatform
  version: string
  fileFormat: string
  fileName: string
  fileSizeBytes: number
  releaseDate: string | null
  fileUpdatedAt: string | null
  systemRequirements: string[]
  categoryKey: string
  categoryLabel: string
  isLatest: boolean
  restricted: boolean
  iconImageId: string | null
  viewUrl: string
  downloadUrl: string
  guideHref: string | null
}

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10.5px] font-bold uppercase tracking-[0.13em] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 truncate text-[13px] font-semibold text-ink" title={value}>
        {value}
      </dd>
    </div>
  )
}

export function PackageCard({
  item,
  icon,
  entitled,
  onDownload,
}: {
  item: PackageCardItem
  icon: ResolvedImage | undefined
  entitled: boolean | null
  onDownload: (item: PackageCardItem) => void
}) {
  // Known to be out of reach: say so on the button rather than opening a
  // dialog whose only outcome is a refusal.
  const locked = item.restricted && entitled === false
  const size = formatFileSize(item.fileSizeBytes)
  const updated = formatResourceDate(item.releaseDate ?? item.fileUpdatedAt)
  const specs = [
    { label: "Platform", value: PLATFORM_LABELS[item.platform] },
    ...(item.version ? [{ label: "Version", value: item.version }] : []),
    ...(item.fileFormat ? [{ label: "Format", value: item.fileFormat }] : []),
    ...(size ? [{ label: "Size", value: size }] : []),
  ]

  return (
    <article
      data-analytics-section={`downloads.package.${item.slug}`}
      data-analytics-label={item.name}
      className="group/card relative flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-[color:var(--glass-edge)] bg-[image:var(--glass-surface)] shadow-[var(--glass-depth)] transition-[border-color,box-shadow,transform,background-image] duration-500 ease-[var(--ease-out-expo)] hover:-translate-y-1.5 hover:border-[color:var(--glass-edge-hover)] hover:bg-[image:var(--glass-surface-hover)] hover:shadow-[var(--glass-depth-hover)] focus-within:border-[color:var(--glass-edge-hover)] focus-within:shadow-[var(--glass-depth-hover)] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      {/* The inner highlight along the top edge: brightens as the card lifts,
          so the whole surface reads as catching more light rather than as a
          box that moved. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent opacity-80 transition-opacity duration-500 group-hover/card:opacity-100"
      />
      {/* A soft blue bloom in the corner nearest the platform mark. Pure
          decoration, so it fades in and never shifts anything. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 -top-16 size-48 rounded-full bg-[radial-gradient(circle,rgba(23,107,255,0.16)_0%,transparent_68%)] opacity-0 blur-xl transition-opacity duration-700 group-hover/card:opacity-100 motion-reduce:transition-none"
      />

      <div className="flex items-start gap-4 p-5 sm:p-6">
        {icon ? (
          <span className="relative size-12 shrink-0 overflow-hidden rounded-2xl bg-white ring-1 ring-inset ring-border/70 sm:size-14">
            <Image src={icon.src} alt="" fill unoptimized={icon.unoptimized} sizes="56px" className="object-contain p-1.5" />
          </span>
        ) : (
          <PlatformMark
            platform={item.platform}
            className="transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover/card:scale-[1.06] motion-reduce:transition-none motion-reduce:group-hover/card:scale-100 sm:size-14 sm:rounded-[1.1rem]"
          />
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {item.categoryLabel && <p className="text-eyebrow text-primary">{item.categoryLabel}</p>}
            {item.isLatest && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.09em] text-[#0f7a4a] ring-1 ring-inset ring-emerald-200">
                <Sparkles aria-hidden="true" className="size-2.5" /> Latest
              </span>
            )}
            {item.restricted && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#eef2f8] px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.09em] text-[#4b5673] ring-1 ring-inset ring-[#dfe5ef]">
                <Lock aria-hidden="true" className="size-2.5" /> Customers
              </span>
            )}
          </div>
          <h3 className="mt-1.5 text-[1.0625rem] font-bold leading-snug tracking-[-0.02em] text-ink transition-colors duration-300 group-hover/card:text-deep-blue sm:text-lg">
            {item.name}
          </h3>
          {item.summary && <p className="mt-2 text-[13.5px] leading-relaxed text-body">{item.summary}</p>}
        </div>
      </div>

      <dl className="relative mx-5 grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl border border-border/60 bg-white/70 px-4 py-3.5 transition-[background-color,border-color] duration-500 group-hover/card:border-primary/20 group-hover/card:bg-white sm:mx-6 sm:grid-cols-4">
        {specs.map((spec) => (
          <Spec key={spec.label} label={spec.label} value={spec.value} />
        ))}
      </dl>

      {(item.fileName || updated) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 px-5 text-[12px] text-muted-foreground sm:px-6">
          {item.fileName && (
            <span className="min-w-0 truncate font-mono text-[11.5px]" title={item.fileName}>
              {item.fileName}
            </span>
          )}
          {updated && <span>{item.releaseDate ? `Released ${updated}` : `File updated ${updated}`}</span>}
        </div>
      )}

      {item.systemRequirements.length > 0 && (
        <ul className="mt-3 space-y-1 px-5 text-[12.5px] leading-relaxed text-body sm:px-6">
          {item.systemRequirements.map((requirement) => (
            <li key={requirement} className="flex gap-2">
              <span aria-hidden="true" className="mt-[0.45rem] size-1 shrink-0 rounded-full bg-primary/60" />
              {requirement}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-2 p-5 pt-5 sm:p-6 sm:pt-5">
        {locked ? (
          <Button size="lg" variant="outline" className="min-w-[11rem] flex-1 sm:flex-none" render={<Link href={`/sign-in?next=${encodeURIComponent("/downloads")}`} />}>
            <Lock aria-hidden="true" /> Sign in to download
          </Button>
        ) : (
          <Button
            size="lg"
            className="min-w-[11rem] flex-1 sm:flex-none"
            onClick={() => onDownload(item)}
            /*
             * Marked, but with no declared event.
             *
             * The delegated listener records a marked element as a plain call
             * to action; the `download_request` itself is reported by the
             * handler, which is the only place that has the slug, platform
             * and category the report groups by. Declaring the event here as
             * well would record it twice — once with those properties and
             * once without — and the per-package figures would then disagree
             * with the total on the same screen.
             */
            {...track(`downloads.package.${item.slug}.download`, `Download ${item.name}`)}
          >
            <Download aria-hidden="true" /> Download
          </Button>
        )}

        {item.viewUrl && !locked ? (
          <Button
            size="lg"
            variant="outline"
            className="flex-1 sm:flex-none"
            render={<a href={item.viewUrl} target="_blank" rel="noopener noreferrer" />}
            onClick={() =>
              getTracker().trackDownload("download_redirect", {
                id: `downloads.package.${item.slug}.drive`,
                label: item.name,
                properties: { resource: item.slug, platform: item.platform, category: item.categoryKey },
              })
            }
            {...track(`downloads.package.${item.slug}.drive`, `Open ${item.name} in Google Drive`)}
          >
            <ExternalLink aria-hidden="true" /> Google Drive
          </Button>
        ) : null}

        {item.guideHref && (
          <Link
            href={item.guideHref}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-semibold text-ink transition-colors hover:text-primary",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            )}
            {...track(`downloads.package.${item.slug}.guide`, `Installation guide for ${item.name}`)}
          >
            <BookOpen aria-hidden="true" className="size-4" /> Installation guide
          </Link>
        )}
      </div>
    </article>
  )
}
