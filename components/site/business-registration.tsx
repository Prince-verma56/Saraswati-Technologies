import * as React from "react"
import { ExternalLink } from "lucide-react"
import type { PublicBusinessIdentity } from "@/lib/admin/validation/business-identity"
import { cn } from "@/lib/utils"

/**
 * The company's statutory registration identifiers.
 *
 * It renders nothing at all unless an administrator has both recorded an
 * internal check and switched an identifier's visibility on — that gate lives
 * in `publicBusinessIdentity`, so an unapproved number can never reach a page
 * that happens to render this component. The wording says only what is true:
 * these are the company's registration numbers, not numbers this site has had
 * confirmed by any government portal.
 */
export function BusinessRegistration({
  identity,
  variant = "light",
  className,
}: {
  identity: PublicBusinessIdentity
  variant?: "light" | "dark"
  className?: string
}) {
  if (!identity.hasPublishedIdentifiers) return null
  const dark = variant === "dark"

  const entries = [
    identity.gstin ? { label: "GSTIN", value: identity.gstin } : null,
    identity.udyamNumber ? { label: "Udyam registration", value: identity.udyamNumber } : null,
  ].filter((entry): entry is { label: string; value: string } => entry !== null)

  return (
    <div className={cn("min-w-0", className)}>
      <p className={cn("text-[10px] font-bold uppercase tracking-[0.15em]", dark ? "text-white/55" : "text-body/55")}>Business registration</p>
      <dl className="mt-2 flex flex-wrap gap-x-7 gap-y-2.5">
        {entries.map((entry) => (
          <div key={entry.label} className="min-w-0">
            <dt className={cn("text-[11px] font-medium", dark ? "text-white/60" : "text-body/65")}>{entry.label}</dt>
            <dd className={cn("font-mono text-[12.5px] font-semibold tracking-[0.01em]", dark ? "text-white" : "text-ink")}>{entry.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/**
 * Link to the company's profile on sap.com.
 *
 * Deliberately plain text, not a badge: a partner profile existing does not by
 * itself establish any partnership tier, and the profile page could not be read
 * to confirm one.
 */
export function SapPartnerProfileLink({ href, className, variant = "light" }: { href: string | null; className?: string; variant?: "light" | "dark" }) {
  if (!href) return null
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "group inline-flex items-center gap-1.5 text-[12.5px] font-semibold underline decoration-current/30 underline-offset-4 transition-colors",
        variant === "dark" ? "text-white/80 hover:text-white" : "text-body hover:text-primary",
        className
      )}
    >
      View our SAP Partner Profile
      <ExternalLink aria-hidden="true" className="size-3.5" />
    </a>
  )
}
