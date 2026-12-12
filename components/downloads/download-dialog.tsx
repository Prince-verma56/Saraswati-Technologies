"use client"

import * as React from "react"
import Link from "next/link"
import { AlertTriangle, CheckCircle2, Download, ExternalLink, FolderOpen, Loader2, LogIn, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { getTracker } from "@/lib/analytics/tracker"
import { isApprovedDownloadUrl } from "@/lib/downloads/drive"
import { formatFileSize, PLATFORM_DETAIL, PLATFORM_LABELS, isHandheld, type DownloadPlatform } from "@/lib/downloads/format"
import { PlatformMark } from "./platform-mark"

/**
 * The confirmation step between pressing Download and the transfer starting.
 *
 * ## Why there is a step at all
 *
 * The next thing that happens is a transfer of several hundred megabytes, on
 * a connection somebody may be paying for by the megabyte. Saying how large
 * it is, and what the file is called, before it begins is worth one click.
 *
 * ## What changed, and why it matters
 *
 * This used to hand the visitor to `drive.google.com`, which — for a file too
 * large for Google to scan — answers with a page headed "Google Drive can't
 * scan this file for viruses". Accurate, and completely wrong in context: it
 * reads as a warning about this company's own software, on a domain that is
 * not this company's. The transfer now starts from here, against the final
 * host, and no Google page is involved.
 *
 * ## What it is still careful not to claim
 *
 * That the download *finished*. The browser owns the transfer once it begins
 * and reports nothing back, so the closing state says the download has
 * started and where to look for it — never that it succeeded.
 */

export interface DownloadDialogPackage {
  slug: string
  name: string
  platform: DownloadPlatform
  version: string
  fileFormat: string
  fileName: string
  fileSizeBytes: number
  /** Present for a public package; empty when entitlement must be checked. */
  downloadUrl: string
  viewUrl: string
  folderUrl: string
  categoryKey: string
  restricted: boolean
  guideHref: string | null
}

type Phase =
  | { kind: "ready" }
  | { kind: "preparing" }
  | { kind: "started"; url: string }
  | { kind: "error"; message: string; folderUrl?: string; requiresSignIn?: boolean }

/**
 * Hands the address to the browser without leaving the page.
 *
 * The response carries `Content-Disposition: attachment`, so a top-level
 * navigation to it becomes a download and the current document stays exactly
 * where it is. A detached anchor is used rather than assigning `location`,
 * because a click keeps the browser's own association between the visitor's
 * gesture and the transfer — which is what stops it being treated as an
 * unsolicited download.
 *
 * ## `no-referrer` is load-bearing. Do not remove it.
 *
 * Google serves this URL two different ways, and the `Referer` header is what
 * decides which. Measured against the real files:
 *
 *     referrer sent     → 200 text/html          — the "can't scan this file
 *                                                   for viruses" page
 *     no referrer       → 200 application/octet-stream, download begins
 *
 * So without this the visitor is dropped on a Google page warning them about
 * software this company publishes itself, which is the exact problem this
 * code exists to avoid. It looks like a privacy nicety; it is the difference
 * between a download and an interstitial.
 */
function handToBrowser(url: string): void {
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.rel = "noreferrer"
  anchor.referrerPolicy = "no-referrer"
  anchor.style.display = "none"
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
}

function MetaRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2 text-sm">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-all text-right font-semibold text-ink">{value}</dd>
    </div>
  )
}

/**
 * ## Why the body is keyed on a request counter
 *
 * Each opening should begin at "ready" rather than showing the outcome of the
 * last download. Resetting that from an effect would render the stale state
 * once before correcting it, and keying on `open` — the obvious shortcut —
 * remounts the subtree at the exact moment Base UI is closing it, which left
 * the dialog stuck on screen with its own close button doing nothing.
 *
 * The parent bumps `requestId` once per Download press. Closing never changes
 * it, so Base UI is left alone to finish closing.
 */
export function DownloadDialog({
  item,
  requestId,
  open,
  onOpenChange,
}: {
  item: DownloadDialogPackage | null
  requestId: number
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => onOpenChange(next)}>
      {item ? <DialogBody key={requestId} item={item} onClose={() => onOpenChange(false)} /> : null}
    </Dialog>
  )
}

function DialogBody({ item, onClose }: { item: DownloadDialogPackage; onClose: () => void }) {
  const [phase, setPhase] = React.useState<Phase>({ kind: "ready" })
  // Read once, at mount, inside the portal — which only renders in the
  // browser, so there is no server snapshot to disagree with.
  const [handheld] = React.useState(() => (typeof navigator === "undefined" ? false : isHandheld(navigator.userAgent)))

  const size = formatFileSize(item.fileSizeBytes)

  const report = (suffix: string) =>
    getTracker().trackDownload("download_redirect", {
      id: `downloads.package.${item.slug}.${suffix}`,
      label: item.name,
      properties: { resource: item.slug, platform: item.platform, category: item.categoryKey },
    })

  /**
   * Checks the host will actually serve the file before navigating to it.
   *
   * The download endpoint sends `Access-Control-Allow-Origin: *`, so this is
   * a cheap HEAD the browser is allowed to read. It exists for one reason: if
   * the file has been removed, or the day's quota is spent, Google answers
   * with an HTML page, and navigating would dump the visitor on it. This way
   * they stay here and read a sentence that makes sense.
   *
   * A probe that cannot complete — offline, blocked by an extension, a CORS
   * quirk — is **not** treated as a failure. Refusing to start a download
   * because a courtesy check failed would be worse than the problem it
   * guards against.
   */
  const hostWillServe = async (url: string): Promise<boolean> => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 6000)
    try {
      const response = await fetch(url, {
        method: "HEAD",
        mode: "cors",
        // Same referrer policy as the navigation below, so the probe and the
        // real request are answered by the same branch of Google's handler.
        referrerPolicy: "no-referrer",
        signal: controller.signal,
      })
      return response.ok
    } catch {
      return true
    } finally {
      window.clearTimeout(timer)
    }
  }

  const onStart = async () => {
    if (phase.kind === "preparing") return
    setPhase({ kind: "preparing" })
    try {
      const response = await fetch("/api/downloads/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: item.slug, intent: "download" }),
      })
      const data = (await response.json()) as { url?: string; folderUrl?: string; error?: string; requiresSignIn?: boolean }

      if (!response.ok || !data.url) {
        setPhase({
          kind: "error",
          message: data.error ?? "This package could not be prepared for download. Please try again.",
          folderUrl: data.folderUrl,
          requiresSignIn: data.requiresSignIn,
        })
        return
      }
      if (!isApprovedDownloadUrl(data.url)) {
        setPhase({ kind: "error", message: "This link could not be verified, so it was not opened.", folderUrl: data.folderUrl })
        return
      }
      if (!(await hostWillServe(data.url))) {
        setPhase({
          kind: "error",
          message: "The file could not be reached on the host just now. This is usually temporary — please try again shortly.",
          folderUrl: data.folderUrl ?? item.folderUrl ?? undefined,
        })
        return
      }

      report("start")
      handToBrowser(data.url)
      setPhase({ kind: "started", url: data.url })
    } catch {
      setPhase({
        kind: "error",
        message: "We could not reach the server to prepare this download. Check your connection and try again.",
        folderUrl: item.folderUrl || undefined,
      })
    }
  }

  const onOpenInDrive = () => {
    if (!item.viewUrl) return
    report("open-drive")
    window.open(item.viewUrl, "_blank", "noopener,noreferrer")
  }

  return (
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
      {/* Right padding clears the close button, which sits in the corner. */}
      <DialogHeader className="flex-row items-start gap-4 pr-9 text-left">
        <PlatformMark platform={item.platform} />
        <div className="min-w-0">
          <DialogTitle className="text-left text-[1.0625rem] leading-snug font-bold tracking-[-0.015em] text-ink">
            Download {item.name}
          </DialogTitle>
          <DialogDescription className="mt-1 text-left text-[13px] leading-relaxed text-muted-foreground">
            For {PLATFORM_DETAIL[item.platform]}
            {item.version ? ` · Version ${item.version}` : ""}
          </DialogDescription>
        </div>
      </DialogHeader>

      <dl className="divide-y divide-border/70 rounded-xl border border-border/70 bg-brand-mist/50 px-4">
        <MetaRow label="File name" value={<span className="font-mono text-[12.5px]">{item.fileName || "—"}</span>} />
        {item.fileFormat && <MetaRow label="Format" value={item.fileFormat} />}
        {size && <MetaRow label="Size" value={size} />}
        <MetaRow label="Operating system" value={PLATFORM_LABELS[item.platform]} />
        <MetaRow
          label="Published by"
          value={
            <span className="inline-flex items-center gap-1.5">
              Saraswati Technologies <ShieldCheck aria-hidden="true" className="size-3.5 text-primary" />
            </span>
          }
        />
      </dl>

      {phase.kind === "ready" && (
        <div className="space-y-3">
          <p className="text-[13px] leading-relaxed text-body">
            The download begins straight away and runs in your browser. A file this size can take a few minutes on a slower connection.
          </p>
          {handheld && (
            <p className="rounded-lg border border-border/70 bg-white px-3 py-2.5 text-[12.5px] leading-relaxed text-muted-foreground">
              You appear to be on a phone or tablet. This is a desktop installer — you may prefer to download it on the computer you intend
              to install it on.
            </p>
          )}
        </div>
      )}

      {phase.kind === "started" && (
        <div className="space-y-3">
          <p className="flex items-start gap-2 rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-3 py-2.5 text-[12.5px] leading-relaxed text-[#0f6b45]">
            <CheckCircle2 aria-hidden="true" className="mt-px size-4 shrink-0" />
            {/* Precisely what is known: the browser has been handed the file. */}
            <span>
              Your download has started. It will appear in your browser&rsquo;s downloads — this page cannot see its progress, so check
              there for the transfer.
            </span>
          </p>
          <p className="text-[12.5px] leading-relaxed text-muted-foreground">
            Nothing happened?{" "}
            <a href={phase.url} rel="noreferrer" referrerPolicy="no-referrer" className="font-semibold text-primary hover:underline">
              Start the download again
            </a>
            .
          </p>
        </div>
      )}

      {phase.kind === "error" && (
        <div className="space-y-2.5">
          <p
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/25 bg-destructive/[0.06] px-3 py-2.5 text-[12.5px] leading-relaxed text-destructive"
          >
            <AlertTriangle aria-hidden="true" className="mt-px size-4 shrink-0" />
            <span>{phase.message}</span>
          </p>
          {phase.requiresSignIn && (
            <Button variant="outline" className="w-full" render={<Link href={`/sign-in?next=${encodeURIComponent("/downloads")}`} />}>
              <LogIn aria-hidden="true" /> Sign in to continue
            </Button>
          )}
          {phase.folderUrl && (
            <Button variant="outline" className="w-full" render={<a href={phase.folderUrl} target="_blank" rel="noopener noreferrer" />}>
              <FolderOpen aria-hidden="true" /> Open the shared folder instead
            </Button>
          )}
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        {phase.kind === "started" ? (
          <Button size="lg" className="w-full" onClick={onClose}>
            <CheckCircle2 aria-hidden="true" /> Done
          </Button>
        ) : (
          <Button size="lg" className="w-full" disabled={phase.kind === "preparing"} onClick={() => void onStart()} aria-live="polite">
            {phase.kind === "preparing" ? (
              <>
                <Loader2 aria-hidden="true" className="animate-spin" /> Preparing…
              </>
            ) : (
              <>
                <Download aria-hidden="true" /> Start Download
              </>
            )}
          </Button>
        )}
        <Button size="lg" variant="outline" className="w-full" disabled={!item.viewUrl} onClick={onOpenInDrive}>
          <ExternalLink aria-hidden="true" /> View in Google Drive
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[12px] text-muted-foreground">
        {item.guideHref ? (
          <Link href={item.guideHref} onClick={onClose} className="font-semibold text-primary hover:underline">
            Read the installation guide
          </Link>
        ) : (
          <span />
        )}
        {item.folderUrl && (
          <a href={item.folderUrl} target="_blank" rel="noopener noreferrer" className="hover:text-primary hover:underline">
            Browse all files
          </a>
        )}
      </div>
    </DialogContent>
  )
}
