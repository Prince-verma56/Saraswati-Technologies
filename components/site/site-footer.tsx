"use client"

import * as React from "react"
import { Container } from "@/components/layout/container"
import { SiteBrand } from "@/components/site/site-brand"
import { PostalAddress } from "@/components/site/postal-address"
import { BusinessRegistration } from "@/components/site/business-registration"
import { LineLink } from "@/components/ui/skiper-ui/skiper40"
import {
  MapPin,
  Clock,
  Phone,
  Mail,
  ArrowUp,
  ExternalLink,
  Globe,
} from "lucide-react"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { useSiteSettings } from "@/components/site/site-settings-provider"
import type { PublicBusinessIdentity } from "@/lib/admin/validation/business-identity"
import { phoneHref, phoneList, whatsappLink, type SiteSettings } from "@/lib/content/contact-links"

// ── Authentic Brand Vector SVGs ─────────────────────────────────────────────

function WhatsAppIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.05 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  )
}

function LinkedInIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 8.76c.94 0 1.7-.76 1.7-1.7s-.76-1.7-1.7-1.7a1.7 1.7 0 0 0-1.7 1.7c0 .94.76 1.7 1.7 1.7m1.4 9.74v-8.37H5.06v8.37h2.8z" />
    </svg>
  )
}

function YouTubeIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  )
}

function XTwitterIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  )
}

// ── Verified Navigation Columns ─────────────────────────────────────────────

const SOLUTIONS_LINKS = [
  { title: "SAP Cloud Hosting", href: "/solutions#cloud-hosting" },
  { title: "On-Premises Dedicated", href: "/solutions#on-premises-servers" },
  { title: "Remote Server Access", href: "/solutions#remote-server-access" },
  { title: "Backup & Recovery", href: "/solutions#backup-dr" },
]

const PRODUCTS_LINKS = [
  { title: "Browse All Products", href: "/products" },
  { title: "Cloud Servers", href: "/products/category/cloud-servers" },
  { title: "On-Premises Servers", href: "/products/category/on-premises-servers" },
]

const SERVICES_LINKS = [
  { title: "System Monitoring", href: "/services#monitoring-telemetry" },
  { title: "Basis Administration", href: "/services#basis-administration" },
  { title: "Landscape Migration", href: "/services#landscape-migration" },
  { title: "HANA DB Administration", href: "/services#hana-administration" },
  { title: "Software & Downloads", href: "/downloads" },
]

// ── Social channels (managed in Company Settings) ───────────────────────────

const SOCIAL_PLATFORMS: Record<SiteSettings["socialLinks"][number]["platform"], { name: string; Icon: (props: { className?: string }) => React.ReactNode }> = {
  linkedin: { name: "LinkedIn", Icon: LinkedInIcon },
  youtube: { name: "YouTube", Icon: YouTubeIcon },
  x: { name: "X", Icon: XTwitterIcon },
  facebook: { name: "Facebook", Icon: Globe },
  instagram: { name: "Instagram", Icon: Globe },
}

const WHATSAPP_MESSAGE = "Hello Saraswati Technologies, I would like to inquire about SAP Hosting Services."

/**
 * Premium Signature Footer for Saraswati Technologies.
 *
 * Light-theme editorial architecture matching the overall website aesthetic:
 * - Fluid organic top arch transition that eliminates harsh cutoff lines.
 * - 5-column balanced enterprise layout with high-contrast text and crisp icons.
 * - Prominent WhatsApp CTA pill and circular outline social icons.
 * - Clearly visible, non-selectable (pointer-events-none) architectural brand watermark.
 * - Compact, proportional height with full accessibility and reduced-motion compliance.
 */
export function SiteFooter({ identity }: { identity?: PublicBusinessIdentity } = {}) {
  const prefersReducedMotion = useReducedMotion()
  const settings = useSiteSettings()
  const whatsappHref = whatsappLink(settings, WHATSAPP_MESSAGE)
  const phones = phoneList(settings)

  const handleScrollToTop = () => {
    if (typeof window !== "undefined") {
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion ? "auto" : "smooth",
      })
    }
  }

  return (
    <footer
      className="relative w-full text-body select-none mt-auto"
      aria-label="Global Site Footer"
    >
      {/* ── 1. Creative Architectural Top Transition (Soft Curved Crest) ─────── */}
      {/*
        Replaces sudden flat divider with an organic, gentle arch curve and
        a luminous ambient accent line that flows naturally out of the page.
      */}
      <div className="relative w-full overflow-hidden leading-none pointer-events-none -mb-px z-10" aria-hidden="true">
        <svg
          viewBox="0 0 1440 28"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-5 sm:h-7 block preserve-3d"
          preserveAspectRatio="none"
        >
          <path
            d="M0 28C360 8 1080 8 1440 28V28H0Z"
            className="fill-[#F5F8FE]"
          />
          <path
            d="M0 28C360 8 1080 8 1440 28"
            stroke="rgba(220, 229, 246, 0.95)"
            strokeWidth="1.5"
          />
        </svg>
      </div>

      {/* ── Footer Main Body Canvas ─────────────────────────────────────────── */}
      <div className="relative w-full bg-gradient-to-b from-[#F5F8FE] via-[#FAFBFD] to-[#EFF4FC] overflow-hidden">
        {/* Subtle Ambient Backlight Glows */}
        <div
          className="absolute -top-24 right-1/4 w-80 h-80 bg-primary/4 rounded-full blur-3xl pointer-events-none -z-0"
          aria-hidden="true"
        />
        <div
          className="absolute -top-20 left-10 w-72 h-72 bg-[#7356F5]/4 rounded-full blur-3xl pointer-events-none -z-0"
          aria-hidden="true"
        />

        {/* ── 2. Top Footer Composition (5 Columns) ────────────────────────── */}
        <div className="relative z-10 pt-8 sm:pt-10 pb-8 sm:pb-10">
          <Container>
            <div data-motion="staggerReveal" className="grid grid-cols-2 gap-x-6 gap-y-9 lg:grid-cols-12 lg:gap-6 xl:gap-10">
              {/* ── Column 1: Brand Identity & Verified Contact Details ─────── */}
              <div className="col-span-2 lg:col-span-4 space-y-4 text-left">
                <SiteBrand />

                {/* Short Description */}
                {settings.shortDescription && (
                  <p className="text-xs text-body leading-relaxed max-w-sm">{settings.shortDescription}</p>
                )}

                {/* Verified Contact Details (High Contrast & Clear) */}
                <div className="space-y-2 pt-1 text-xs">
                  {/* Physical Address */}
                  <div className="flex items-start gap-2.5 text-body">
                    <MapPin className="size-3.5 text-primary shrink-0 mt-0.5" />
                    <PostalAddress value={settings.address} className="leading-snug text-muted-foreground" />
                  </div>

                  {/* Operations Timings */}
                  <div className="flex items-center gap-2.5 text-body">
                    <Clock className="size-3.5 text-primary shrink-0" />
                    <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                      <span className="size-1.5 rounded-full bg-emerald-500 inline-block" />
                      {settings.businessHours}
                    </span>
                  </div>

                  {/* Telephone Lines */}
                  <div className="flex items-center gap-2.5 text-body">
                    <Phone className="size-3.5 text-primary shrink-0" />
                    <div className="flex flex-wrap items-center gap-x-2 font-medium text-ink">
                      {phones.map((phone, idx) => (
                        <React.Fragment key={phone}>
                          <LineLink
                            href={phoneHref(phone)}
                            className="transition-colors hover:text-deep-blue"
                          >
                            {phone}
                          </LineLink>
                          {idx < phones.length - 1 && <span className="text-border">·</span>}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>

                  {/* Support Email */}
                  <div className="flex items-center gap-2.5">
                    <Mail className="size-3.5 text-primary shrink-0" />
                    <LineLink
                      href={`mailto:${settings.supportEmail}`}
                      className="font-medium text-primary"
                    >
                      {settings.supportEmail}
                    </LineLink>
                  </div>
                </div>
              </div>

              {/* ── Column 2: Solutions ────────────────────────────────────── */}
              <div className="lg:col-span-2 space-y-3 text-left">
                <h3 className="text-[11px] font-mono font-bold tracking-widest text-ink uppercase">
                  Solutions
                </h3>
                <ul className="space-y-2.5 text-xs">
                  {SOLUTIONS_LINKS.map((link) => (
                    <li key={link.title}>
                      <LineLink
                        href={link.href}
                        className="text-muted-foreground transition-colors duration-200 hover:text-deep-blue"
                      >
                        {link.title}
                      </LineLink>
                    </li>
                  ))}
                </ul>
              </div>

              {/* ── Column 3: Products ─────────────────────────────────────── */}
              <div className="lg:col-span-2 space-y-3 text-left">
                <h3 className="text-[11px] font-mono font-bold tracking-widest text-ink uppercase">
                  Products
                </h3>
                <ul className="space-y-2.5 text-xs">
                  {PRODUCTS_LINKS.map((link) => (
                    <li key={link.title}>
                      <LineLink
                        href={link.href}
                        className="text-muted-foreground transition-colors duration-200 hover:text-deep-blue"
                      >
                        {link.title}
                      </LineLink>
                    </li>
                  ))}
                </ul>
              </div>

              {/* ── Column 4: Services ─────────────────────────────────────── */}
              <div className="lg:col-span-2 space-y-3 text-left">
                <h3 className="text-[11px] font-mono font-bold tracking-widest text-ink uppercase">
                  Services
                </h3>
                <ul className="space-y-2.5 text-xs">
                  {SERVICES_LINKS.map((link) => (
                    <li key={link.title}>
                      <LineLink
                        href={link.href}
                        className="text-muted-foreground transition-colors duration-200 hover:text-deep-blue"
                      >
                        {link.title}
                      </LineLink>
                    </li>
                  ))}
                </ul>
              </div>

              {/* ── Column 5: Connect & Direct Channels ─────────────────────── */}
              <div className="col-span-2 sm:col-span-1 lg:col-span-2 space-y-3.5 text-left">
                <h3 className="text-[11px] font-mono font-bold tracking-widest text-ink uppercase">
                  Connect
                </h3>

                <p className="text-xs text-muted-foreground leading-relaxed">
                  Have questions regarding SAP deployment, cloud migration, or dedicated hardware? Talk with our team directly.
                </p>

                {/* Prominent WhatsApp CTA Pill Button */}
                {whatsappHref && (
                  <div>
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-border/90 text-ink hover:text-deep-blue hover:border-primary/50 hover:bg-surface-soft shadow-xs text-xs font-semibold transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    aria-label="Chat with our engineering team on WhatsApp"
                  >
                    <WhatsAppIcon className="size-4 text-[#25D366] transition-transform group-hover:scale-110" />
                    <span>Chat with Our Team</span>
                  </a>
                </div>
                )}

                {/* Social Brand Icons */}
                <div className="pt-0.5">
                  <div className="flex items-center gap-2">
                    {settings.socialLinks.map(({ platform, url }) => {
                      const { name, Icon } = SOCIAL_PLATFORMS[platform]
                      return (
                      <a
                        key={url}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="size-8 rounded-full border border-border/80 bg-white hover:bg-surface-soft hover:border-primary/40 text-muted-foreground hover:text-deep-blue flex items-center justify-center transition-all duration-200 hover:scale-105 shadow-2xs outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        aria-label={`Saraswati Technologies on ${name} (opens in a new tab)`}
                      >
                        <Icon className="size-3.5" />
                      </a>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>
          </Container>
        </div>

        {/* ── 3. High-Visibility Non-Selectable Architectural Wordmark ────────── */}
        {/*
          Watermark typography is now clearly visible with crisp contrast,
          styled with pointer-events-none and select-none to ensure it remains
          a purely visual, non-selectable background signature without clutter.
        */}
        <div
          className="relative w-full overflow-hidden pointer-events-none select-none border-t border-border/50 pt-6 sm:pt-8"
          aria-hidden="true"
        >
          <div className="relative z-10 flex flex-col items-center px-2">
            {/* Letters rise from their masks as the footer enters (data-motion="wordmark"). */}
            <div
              data-motion="wordmark"
              className="flex w-full justify-center font-black uppercase leading-[0.82] tracking-[-0.045em] text-[min(16.5vw,16rem)]"
            >
              {"SARASWATI".split("").map((letter, index) => (
                <span key={`${letter}-${index}`} className="wordmark-letter-mask">
                  <span
                    data-wordmark-letter
                    className="wordmark-letter bg-gradient-to-b from-[#111A3A]/30 via-[#176BFF]/20 to-[#176BFF]/[0.03] bg-clip-text text-transparent"
                  >
                    {letter}
                  </span>
                </span>
              ))}
            </div>
            <div className="mb-5 mt-3 text-[10px] font-extrabold uppercase tracking-[0.75em] text-primary/55 sm:mb-6 sm:text-xs [margin-right:-0.75em]">
              Technologies
            </div>
          </div>
        </div>

        {/* ── 4. Bottom Signature Bar ────────────────────────────────────────── */}
        <div className="relative z-10 border-t border-border/80 bg-white/75 backdrop-blur-sm">
          <Container>
            {/* Statutory identifiers, shown only once an administrator has
                verified them internally and switched them on. */}
            {identity?.hasPublishedIdentifiers && (
              <BusinessRegistration identity={identity} className="border-b border-border/70 py-4" />
            )}

            {/* Right padding keeps the back-to-top control clear of the WhatsApp button. */}
            <div className="flex flex-col items-center justify-between gap-3 pb-24 pt-4 text-xs text-muted-foreground sm:gap-4 md:flex-row md:pb-4 md:pr-20">
              {/* Left: Copyright */}
              <div className="flex items-center gap-2 order-2 md:order-1 text-center md:text-left">
                <span>{settings.footerCopyright}</span>
              </div>

              {/* Middle: Compliance & Legal Policies */}
              <nav
                className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 text-xs order-1 md:order-2"
                aria-label="Legal links"
              >
                {settings.legalLinks.map((link, index) => (
                  <React.Fragment key={link.href}>
                    {index > 0 && (
                      <span className="text-border" aria-hidden="true">·</span>
                    )}
                    <LineLink href={link.href} className="transition-colors duration-200 hover:text-ink">
                      {link.label}
                    </LineLink>
                  </React.Fragment>
                ))}
              </nav>

              {/* Right: Agency Credit & Back to Top Button */}
              <div className="flex items-center gap-3.5 order-3">
                {/* The Angaar Labs Agency Credit */}
                <a
                  href="https://theangaarlabs.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex items-center gap-1.5 text-[11px] font-mono tracking-wider uppercase text-muted-foreground hover:text-ink transition-colors outline-none focus-visible:ring-1 focus-visible:ring-primary rounded"
                  aria-label="Made with passion by The Angaar Labs (opens in new tab)"
                >
                  <span>Made with</span>
                  <span className="text-rose-500 transition-transform duration-200 group-hover:scale-125 inline-block">
                    ♥
                  </span>
                  <span>by</span>
                  <span className="font-bold text-ink group-hover:text-deep-blue transition-colors underline decoration-border underline-offset-4 group-hover:decoration-primary">
                    THE ANGAAR LABS
                  </span>
                  <ExternalLink className="size-2.5 text-muted-foreground group-hover:text-deep-blue transition-colors ml-0.5" />
                </a>

                {/* Back to Top Circular Button */}
                <button
                  type="button"
                  onClick={handleScrollToTop}
                  className="size-7 rounded-full border border-border/80 bg-white hover:bg-surface-soft hover:border-primary/40 text-muted-foreground hover:text-deep-blue flex items-center justify-center transition-all duration-200 hover:-translate-y-0.5 outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer shrink-0 shadow-2xs"
                  aria-label="Back to top of page"
                  title="Back to top"
                >
                  <ArrowUp className="size-3" />
                </button>
              </div>
            </div>
          </Container>
        </div>
      </div>
    </footer>
  )
}
