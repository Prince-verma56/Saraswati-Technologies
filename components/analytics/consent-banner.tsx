"use client"

import Link from "next/link"
import { BarChart3, X } from "lucide-react"
import { setConsent } from "@/lib/analytics/consent"
import { Button } from "@/components/ui/button"
import { useConsent } from "./use-consent"

/**
 * Asks before anything non-essential is collected.
 *
 * ## Why it is not pre-ticked, and why both buttons look the same
 *
 * A banner where refusing is harder than agreeing is not a choice, and a
 * consent record obtained that way is worth nothing. Accept and decline are
 * given the same weight, the decline is a real button rather than a link in
 * the corner, and closing the banner declines rather than quietly agreeing.
 *
 * Nothing is collected while this is on screen. There is no identifier, no
 * session and no event until somebody presses Accept — so an unanswered
 * banner is the same as a refusal, which is the only honest default.
 */
export function ConsentBanner() {
  const state = useConsent()

  // No mount gate is needed: the store's server snapshot is "unknown", so the
  // prerendered markup and the first client render agree, and React swaps in
  // the real answer straight after hydration.
  if (state !== "unknown") return null

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Analytics preferences"
      className="fixed inset-x-0 bottom-0 z-50 p-3 sm:p-4"
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-3 rounded-2xl border border-border/80 bg-white/95 p-4 shadow-[0_18px_44px_-24px_rgba(16,43,117,0.45)] backdrop-blur sm:flex-row sm:items-center sm:gap-4 sm:p-5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/[0.08] text-primary">
          <BarChart3 className="size-4" aria-hidden />
        </span>

        <p className="min-w-0 flex-1 text-[12.5px] leading-relaxed text-muted-foreground">
          <strong className="font-semibold text-ink">We&rsquo;d like to understand how this site is used.</strong>{" "}
          Anonymous counts only &mdash; which pages are read and which sections hold attention. No name, no e-mail, no
          IP address, and nothing shared with anyone else.{" "}
          <Link href="/policies/privacy" className="font-medium text-primary underline underline-offset-2">
            Privacy policy
          </Link>
        </p>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="flex-1 text-xs font-semibold sm:flex-none"
            onClick={() => setConsent("denied")}
          >
            Decline
          </Button>
          <Button
            type="button"
            size="sm"
            className="flex-1 text-xs font-bold sm:flex-none"
            onClick={() => setConsent("granted")}
          >
            Accept
          </Button>
          <button
            type="button"
            aria-label="Close and decline"
            // Dismissing is declining. A banner that collects on dismissal is
            // the thing this is meant not to be.
            onClick={() => setConsent("denied")}
            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <X className="size-3.5" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  )
}
