import Link from "next/link"
import { Download, Eye } from "lucide-react"
import { Button } from "@/components/ui/button"
import { track } from "@/lib/analytics/attributes"

/**
 * The setup guide, offered on its own before the installers.
 *
 * ## Where it sits, and why
 *
 * Directly under the package cards: the moment somebody has the installer is
 * the moment they need the document, and the only other route to it was a
 * button marked "Open the shared folder" — which hands them to Google Drive,
 * where the guide sits unlabelled beside two large binaries. This band names
 * the document, says what it covers and how big it is, and downloads it
 * directly, so the folder can go back to being a fallback for a broken link.
 *
 * ## Why it is short
 *
 * It is a signpost, not the guide's own card. The full card — with the
 * document's first page on show — is in the guides section below it, and
 * "Preview" scrolls there rather than reproducing it here.
 */

export interface GuideBandItem {
  title: string
  /** The owner's own sentence about what the guide covers. */
  description: string
  /** "PDF · 6 pages · 449 KB" — only the parts actually known about the file. */
  meta: string
  fileName: string
  /** Where "Preview" goes: the guide's own card, or the section holding several. */
  anchor: string
  /** The file itself. Empty for a restricted guide, whose address is withheld. */
  downloadHref: string
  /** Ours to serve (so the browser is told to save it) or Drive's to serve. */
  isUpload: boolean
}

/**
 * A sheet of paper, drawn rather than iconified.
 *
 * The download centre keeps Lucide glyphs for controls and does not let them
 * stand in as artwork; this is the one thing in the band that has to read as
 * "a document" before anything is read at all, so it is drawn.
 */
function PdfMark() {
  return (
    <svg
      viewBox="0 0 40 50"
      aria-hidden="true"
      className="size-11 shrink-0 drop-shadow-[0_6px_14px_rgba(16,43,117,0.18)] sm:size-12"
    >
      <path d="M3 4a4 4 0 0 1 4-4h16l14 14v32a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" fill="#ffffff" stroke="#dfe5ef" strokeWidth="1.5" />
      <path d="M23 0l14 14H26a3 3 0 0 1-3-3Z" fill="#eef2f8" />
      <rect x="9" y="20" width="18" height="2" rx="1" fill="#dfe5ef" />
      <rect x="9" y="25" width="13" height="2" rx="1" fill="#dfe5ef" />
      <rect x="3" y="31" width="27" height="13" rx="3" fill="#c2183b" />
      <text x="16.5" y="40.5" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#ffffff">
        PDF
      </text>
    </svg>
  )
}

export function GuideBand({ guide }: { guide: GuideBandItem }) {
  return (
    <section
      id="setup-guide"
      aria-labelledby="setup-guide-heading"
      data-analytics-section="downloads.setup-guide"
      data-analytics-label={guide.title}
      data-motion="softReveal"
      className="mt-8 flex flex-col gap-4 rounded-[1.5rem] border border-border/80 bg-[linear-gradient(135deg,#ffffff_0%,#f7f9fe_100%)] p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:gap-5"
    >
      <PdfMark />

      <div className="min-w-0 flex-1">
        <p className="text-eyebrow text-primary">Setup guide</p>
        <h2
          id="setup-guide-heading"
          className="mt-1 text-[1rem] font-bold leading-snug tracking-[-0.02em] text-ink sm:text-[1.0625rem]"
        >
          {guide.title}
        </h2>
        {guide.description && (
          <p className="mt-1.5 line-clamp-2 text-[13.5px] leading-relaxed text-body">{guide.description}</p>
        )}
        {guide.meta && <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">{guide.meta}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
        {guide.downloadHref && (
          <Button
            className="flex-1 sm:flex-none"
            render={
              guide.isUpload ? (
                <a href={guide.downloadHref} download={guide.fileName || undefined} />
              ) : (
                <a href={guide.downloadHref} target="_blank" rel="noopener noreferrer" />
              )
            }
            {...track("downloads.setup-guide.download", `Download ${guide.title}`)}
          >
            <Download aria-hidden="true" /> Download PDF
          </Button>
        )}
        <Button
          variant="outline"
          className="flex-1 sm:flex-none"
          render={<Link href={guide.anchor} />}
          {...track("downloads.setup-guide.preview", `Preview ${guide.title}`)}
        >
          <Eye aria-hidden="true" /> Preview
        </Button>
      </div>
    </section>
  )
}
