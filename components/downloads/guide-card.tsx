"use client"

import * as React from "react"
import Link from "next/link"
import { Download, ExternalLink, FileText, Lock, Maximize2, ShieldQuestion } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getTracker } from "@/lib/analytics/tracker"
import { track } from "@/lib/analytics/attributes"
import { formatFileSize, formatResourceDate, PLATFORM_LABELS, type DownloadPlatform } from "@/lib/downloads/format"
import { PlatformMark } from "./platform-mark"

/**
 * An installation guide, with its first page on show.
 *
 * ## Why the preview is loaded on demand
 *
 * A page with four guides on it should not open four PDF viewers before
 * anybody has asked to read one. Each card shows a cover plate until it is
 * pressed, and only then mounts the viewer — so the page stays light, and
 * the heaviest thing on it is the one the visitor actually wanted.
 *
 * ## Two sources, two viewers
 *
 * A guide held in our own storage is rendered in an `<object>`, which falls
 * back to a link when the browser has no PDF viewer — mobile Safari and most
 * Android browsers do not. A guide held in Drive is rendered in Drive's own
 * viewer, which works in those browsers because Google renders the pages
 * server-side. Both carry an explicit "open in a new tab" action, because an
 * embedded viewer is a poor place to read three pages on a phone whatever the
 * technology.
 */

export interface GuideCardItem {
  slug: string
  title: string
  description: string
  categoryKey: string
  categoryLabel: string
  platforms: DownloadPlatform[]
  source: "upload" | "drive"
  fileName: string
  fileSizeBytes: number
  pageCount: number | null
  documentUpdatedAt: string | null
  restricted: boolean
  /** Our own delivery path, for an uploaded guide. Empty when restricted. */
  filePath: string
  /** Drive's viewer, for a Drive-hosted guide. Empty when restricted. */
  previewUrl: string
  viewUrl: string
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-mist px-2.5 py-1 text-[11.5px] font-semibold text-[#44506d] ring-1 ring-inset ring-border/70">
      {children}
    </span>
  )
}

export function GuideCard({ item, entitled }: { item: GuideCardItem; entitled: boolean | null }) {
  const [previewing, setPreviewing] = React.useState(false)
  const openHref = item.source === "drive" ? item.viewUrl : item.filePath
  /**
   * A restricted guide is openable only once the visitor is known to be
   * entitled. While that is still being established (`null`) the card neither
   * invites nor refuses: it offers the action and lets the guarded route have
   * the final word, which it has anyway.
   */
  const locked = item.restricted && entitled === false
  const available = Boolean(openHref) && !locked

  const report = (type: "document_open" | "document_download", suffix: string) =>
    getTracker().trackDownload(type, {
      id: `downloads.guide.${item.slug}.${suffix}`,
      label: item.title,
      properties: { resource: item.slug, category: item.categoryKey, source: item.source },
    })

  const meta = [
    item.pageCount ? `${item.pageCount} page${item.pageCount === 1 ? "" : "s"}` : "",
    formatFileSize(item.fileSizeBytes),
    item.documentUpdatedAt ? `Updated ${formatResourceDate(item.documentUpdatedAt)}` : "",
  ].filter(Boolean)

  return (
    <article
      id={`guide-${item.slug}`}
      data-analytics-section={`downloads.guide.${item.slug}`}
      data-analytics-label={item.title}
      className="group/guide flex h-full scroll-mt-28 flex-col overflow-hidden rounded-[1.75rem] border border-border/80 bg-white shadow-[var(--shadow-card)] transition-[border-color,box-shadow,transform] duration-500 ease-[var(--ease-out-expo)] hover:-translate-y-1 hover:border-primary/30 hover:shadow-float focus-within:border-primary/30 focus-within:shadow-float motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      {/* The preview plate. A fixed aspect keeps a row of cards aligned
          whether or not anybody has opened a viewer in one of them. */}
      <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-border/70 bg-brand-mist">
        {previewing && available ? (
          item.source === "drive" ? (
            <iframe
              src={item.previewUrl}
              title={`${item.title} — preview`}
              loading="lazy"
              allow="autoplay"
              className="size-full border-0 bg-white"
            />
          ) : (
            <object data={`${item.filePath}#view=FitH`} type="application/pdf" className="size-full bg-white" aria-label={`${item.title} — preview`}>
              {/* Shown where the browser has no built-in PDF viewer. */}
              <div className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center">
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  Your browser cannot display PDFs inline.
                </p>
                <Button size="sm" variant="outline" render={<a href={item.filePath} target="_blank" rel="noopener noreferrer" />}>
                  Open the guide in a new tab
                </Button>
              </div>
            </object>
          )
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-3 px-6 text-center">
            <span
              aria-hidden="true"
              className="flex size-14 items-center justify-center rounded-2xl bg-[linear-gradient(145deg,#c2183b_0%,#e03c5c_60%,#f06a85_100%)] text-white shadow-[0_14px_30px_-16px_rgba(194,24,59,0.7)]"
            >
              <FileText className="size-7" />
            </span>
            {available ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setPreviewing(true)
                  report("document_open", "preview")
                }}
              >
                <Maximize2 aria-hidden="true" /> Preview the guide
              </Button>
            ) : (
              <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-muted-foreground">
                <Lock aria-hidden="true" className="size-3.5" />
                {item.restricted ? "Sign in to read this guide" : "This guide is not available yet"}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-1.5">
          {item.categoryLabel && <p className="text-eyebrow text-primary">{item.categoryLabel}</p>}
          {item.restricted && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#eef2f8] px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.09em] text-[#4b5673] ring-1 ring-inset ring-[#dfe5ef]">
              <Lock aria-hidden="true" className="size-2.5" /> Customers
            </span>
          )}
        </div>

        <h3 className="mt-1.5 text-[1.0625rem] font-bold leading-snug tracking-[-0.02em] text-ink transition-colors duration-300 group-hover/guide:text-deep-blue">
          {item.title}
        </h3>
        {item.description && <p className="mt-2 text-[13.5px] leading-relaxed text-body">{item.description}</p>}

        {(meta.length > 0 || item.platforms.length > 0) && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {item.platforms.map((platform) => (
              <Chip key={platform}>
                <PlatformMark platform={platform} size="sm" className="!size-4 !rounded-[0.3rem] !ring-0 !shadow-none" />
                {PLATFORM_LABELS[platform]}
              </Chip>
            ))}
            {meta.map((entry) => (
              <Chip key={entry}>{entry}</Chip>
            ))}
          </div>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
          {available ? (
            <>
              <Button
                className="flex-1 sm:flex-none"
                render={<a href={openHref} target="_blank" rel="noopener noreferrer" />}
                onClick={() => report("document_open", "open")}
                {...track(`downloads.guide.${item.slug}.open`, item.title)}
              >
                <ExternalLink aria-hidden="true" /> Open in new tab
              </Button>
              {item.source === "upload" ? (
                <Button
                  variant="outline"
                  className="flex-1 sm:flex-none"
                  render={<a href={item.filePath} download={item.fileName || undefined} />}
                  onClick={() => report("document_download", "download")}
                >
                  <Download aria-hidden="true" /> Download PDF
                </Button>
              ) : (
                <Button
                  variant="outline"
                  className="flex-1 sm:flex-none"
                  render={<a href={item.viewUrl} target="_blank" rel="noopener noreferrer" />}
                  onClick={() => report("document_download", "download")}
                >
                  <Download aria-hidden="true" /> Download from Drive
                </Button>
              )}
            </>
          ) : item.restricted ? (
            <Button variant="outline" className="w-full" render={<Link href={`/sign-in?next=${encodeURIComponent("/downloads")}`} />}>
              <Lock aria-hidden="true" /> Sign in to read
            </Button>
          ) : (
            <p className="flex items-start gap-2 text-[12.5px] leading-relaxed text-muted-foreground">
              <ShieldQuestion aria-hidden="true" className="mt-px size-4 shrink-0" />
              This guide is listed but its file has not been published yet.
            </p>
          )}
        </div>
      </div>
    </article>
  )
}
