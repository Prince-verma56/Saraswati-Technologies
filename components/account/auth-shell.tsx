import * as React from "react"
import Link from "next/link"
import { cn } from "@/lib/utils"

/**
 * The frame every authentication page shares.
 *
 * One component so the sign-in, registration and recovery pages cannot drift
 * apart — a recovery page that looks unlike the rest of the site is exactly
 * what a phishing page looks like, so consistency here is a security property
 * as much as a visual one.
 */
export function AuthShell({
  title,
  description,
  children,
  footer,
  width = "narrow",
}: {
  title: string
  description?: string
  children: React.ReactNode
  footer?: React.ReactNode
  width?: "narrow" | "wide"
}) {
  return (
    <div className={cn("mx-auto w-full", width === "narrow" ? "max-w-md" : "max-w-xl")}>
      <div className="rounded-3xl border border-border/80 bg-white p-6 shadow-card sm:p-8">
        <div className="space-y-1.5">
          <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">{title}</h1>
          {description && <p className="text-[13px] leading-relaxed text-muted-foreground">{description}</p>}
        </div>
        <div className="mt-6">{children}</div>
      </div>
      {footer && <div className="mt-5 text-center text-[13px] text-muted-foreground">{footer}</div>}
    </div>
  )
}

export function AuthLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {children}
    </Link>
  )
}

/** A result banner. `tone` decides whether it reads as reassurance or a problem. */
export function AuthNotice({
  tone,
  children,
}: {
  tone: "info" | "success" | "error"
  children: React.ReactNode
}) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-xl border px-4 py-3 text-[13px] leading-relaxed",
        tone === "error" && "border-destructive/25 bg-destructive/[0.06] font-medium text-destructive",
        tone === "success" && "border-emerald-500/25 bg-emerald-50 text-emerald-800",
        tone === "info" && "border-border bg-surface text-muted-foreground"
      )}
    >
      {children}
    </p>
  )
}
