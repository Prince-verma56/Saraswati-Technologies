"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowLeft, Headphones, RotateCcw } from "lucide-react"

/**
 * Branded recovery screen for runtime errors inside site routes. Visitors see a
 * plain-language message and a reference code only — never a stack trace.
 */
export default function SiteError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : ""

  React.useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <section className="relative isolate flex min-h-[70vh] items-center overflow-hidden py-20" aria-labelledby="error-heading">
      <div aria-hidden="true" className="nf-grid absolute inset-0 -z-10" />
      <div className="mx-auto w-full max-w-2xl px-5 text-center">
        <span className="nf-rise mx-auto flex size-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-brand-violet text-white shadow-[0_18px_40px_-16px_rgba(23,107,255,0.7)]">
          <RotateCcw className="size-7" />
        </span>
        <p className="nf-rise text-eyebrow mt-8 text-primary" style={{ animationDelay: "0.06s" }}>
          Something interrupted this page
        </p>
        <h1 id="error-heading" className="nf-rise text-section mt-4 text-ink" style={{ animationDelay: "0.12s" }}>
          We couldn&apos;t finish loading this view
        </h1>
        <p className="nf-rise text-lead mx-auto mt-4 max-w-lg text-body" style={{ animationDelay: "0.18s" }}>
          It&apos;s usually temporary. Try again — and if it keeps happening, our support team is available around the clock.
        </p>
        <div className="nf-rise mt-9 flex flex-col justify-center gap-3 sm:flex-row" style={{ animationDelay: "0.24s" }}>
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink px-7 text-sm font-bold text-white transition-colors hover:bg-primary"
          >
            <RotateCcw className="size-4" />
            Try again
          </button>
          <Link href="/" className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-border bg-white px-7 text-sm font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary">
            <ArrowLeft className="size-4" />
            Return home
          </Link>
          <Link href="/contact" className="inline-flex h-12 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold text-primary hover:underline">
            <Headphones className="size-4" />
            Contact support
          </Link>
        </div>
        {digest && (
          <p className="mt-8 font-mono text-xs text-muted-foreground">Reference: {digest}</p>
        )}
      </div>
    </section>
  )
}
