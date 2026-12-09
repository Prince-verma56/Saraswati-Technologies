"use client"

import { useSiteSettings } from "@/components/site/site-settings-provider"
import { WhatsAppMark } from "@/components/site/whatsapp-mark"
import { whatsappLink } from "@/lib/content/contact-links"
import { cn } from "@/lib/utils"

/**
 * The standing offer to beat the listed price.
 *
 * The business lists a small self-serve menu — short terms, one user — and
 * quotes a discount for anything larger. That offer is useless if a customer
 * only discovers it by choosing a combination that happens to be unpriced, so
 * this sits under every configurator whether or not the current selection has
 * a price.
 *
 * The number comes from Company Settings, so there is one place to change it,
 * and the message carries the configuration the customer is looking at.
 */
export function SalesQuoteLink({
  productTitle,
  selection,
  tone = "subtle",
  className,
}: {
  productTitle: string
  /** Lines describing what is on screen, e.g. "Access duration: 3 Months". */
  selection?: string[]
  /** `subtle` is a quiet line under a price; `panel` is the full prompt. */
  tone?: "subtle" | "panel"
  className?: string
}) {
  const settings = useSiteSettings()
  const href = whatsappLink(
    settings,
    [
      `Hello Saraswati Technologies, I would like a discounted price for ${productTitle}.`,
      ...(selection?.length ? ["", ...selection] : []),
    ].join("\n")
  )

  if (!href) {
    return (
      <p className={cn("text-[11.5px] leading-snug text-muted-foreground", className)}>
        Need a longer term or more users? Call {settings.primaryPhone} and our team will quote it.
      </p>
    )
  }

  if (tone === "panel") {
    return (
      <div className={cn("space-y-3 rounded-2xl border border-[#25D366]/35 bg-[#25D366]/[0.06] p-4", className)}>
        <p className="text-[12.5px] leading-relaxed text-ink">
          <strong className="font-semibold">This configuration is quoted, not listed.</strong> For longer terms and larger
          teams our sales team confirms a discounted price directly.
        </p>
        <WhatsAppButton href={href} />
        {selection?.length ? (
          <p className="text-[11px] leading-snug text-muted-foreground">
            Your selection — {selection.join(" · ").replace(/[A-Za-z ]+: /g, "")} — is included in the message.
          </p>
        ) : null}
      </div>
    )
  }

  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#25D366]/30 bg-[#25D366]/[0.05] px-3.5 py-2.5", className)}>
      <p className="min-w-0 text-[11.5px] leading-snug text-ink">
        Need a <strong className="font-semibold">longer term</strong>, <strong className="font-semibold">more users</strong>{" "}
        or several environments? Our team quotes a discounted price.
      </p>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[#25D366] px-3 text-[12px] font-bold text-white transition-[background-color,transform] duration-300 hover:-translate-y-0.5 hover:bg-[#1eb855] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2"
      >
        <WhatsAppMark className="size-3.5 shrink-0" />
        Get a better price
      </a>
    </div>
  )
}

function WhatsAppButton({ href }: { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex h-11 items-center gap-2 rounded-full bg-[#25D366] px-5 text-[13px] font-bold text-white shadow-[0_10px_24px_-12px_rgba(37,211,102,0.8)] transition-[background-color,transform] duration-300 hover:-translate-y-0.5 hover:bg-[#1eb855] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2"
    >
      <WhatsAppMark className="size-4 shrink-0" />
      Get a price on WhatsApp
    </a>
  )
}
