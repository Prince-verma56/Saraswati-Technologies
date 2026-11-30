import Link from "next/link"
import { Container } from "@/components/layout/container"
import { SiteBrand } from "./site-brand"
import {
  FOOTER_SECTIONS,
  COMPANY_CONTACT_DETAILS,
} from "@/content/footer"
import { Phone, Mail, MapPin, Clock } from "lucide-react"

/**
 * Global responsive SiteFooter component.
 * Sourced entirely from verified source audit and approved architectural reference.
 */
export function SiteFooter() {
  return (
    <footer className="w-full bg-[#F4F7FD] border-t border-border mt-auto pt-14 pb-8 text-sm">
      <Container>
        {/* Main Footer Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-8 pb-12 border-b border-border/80">
          {/* Column 1 & 2: Brand & Contact Info */}
          <div className="lg:col-span-2 space-y-4">
            <SiteBrand />
            <p className="text-xs text-body leading-relaxed max-w-sm">
              Enterprise-grade SAP hosting, remote server access, implementation, upgrades,
              and 24x7 managed technical Basis support services since {COMPANY_CONTACT_DETAILS.foundedYear}.
            </p>

            {/* Verified Contact Details Block */}
            <div className="space-y-2 pt-2 text-xs text-body">
              <div className="flex items-start gap-2.5">
                <MapPin className="size-4 text-primary shrink-0 mt-0.5" />
                <span className="leading-snug text-muted-foreground">
                  {COMPANY_CONTACT_DETAILS.address}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Clock className="size-4 text-primary shrink-0" />
                <span className="text-muted-foreground">{COMPANY_CONTACT_DETAILS.timings}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="size-4 text-primary shrink-0" />
                <div className="flex flex-wrap gap-x-2 text-ink font-medium">
                  {COMPANY_CONTACT_DETAILS.phones.map((p) => (
                    <a key={p} href={`tel:${p.replace(/[^+\d]/g, "")}`} className="hover:text-primary">
                      {p}
                    </a>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="size-4 text-primary shrink-0" />
                <a
                  href={`mailto:${COMPANY_CONTACT_DETAILS.email}`}
                  className="text-primary hover:underline font-medium"
                >
                  {COMPANY_CONTACT_DETAILS.email}
                </a>
              </div>
            </div>

            {/* Social Links */}
            <div className="flex items-center gap-3 pt-2">
              {COMPANY_CONTACT_DETAILS.socialLinks.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-md bg-surface border border-border text-[11px] font-medium text-body hover:text-primary hover:border-primary/40 transition-colors"
                >
                  {social.label}
                </a>
              ))}
            </div>
          </div>

          {/* Columns 3, 4, 5, 6: Navigation Categories */}
          {FOOTER_SECTIONS.map((section) => (
            <div key={section.title} className="space-y-3">
              <h3 className="text-xs font-bold text-ink uppercase tracking-wider">
                {section.title}
              </h3>
              <ul className="space-y-2 text-xs">
                {section.links.map((link) => (
                  <li key={link.title}>
                    <Link
                      href={link.href}
                      className="text-body hover:text-primary transition-colors flex items-center justify-between group"
                    >
                      <span>{link.title}</span>
                      {link.badge && (
                        <span className="text-[10px] text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                          {link.badge}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom Bar: Copyright & Compliance */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <p>
            © 2026 {COMPANY_CONTACT_DETAILS.name}. All rights reserved.
          </p>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <Link href="/policies/privacy-policy" className="hover:text-ink transition-colors">
              Privacy Policy
            </Link>
            <span className="text-border">•</span>
            <Link href="/policies/terms-and-conditions" className="hover:text-ink transition-colors">
              Terms &amp; Conditions
            </Link>
            <span className="text-border">•</span>
            <Link href="/policies/disclaimer" className="hover:text-ink transition-colors">
              Legal Disclaimer
            </Link>
            <span className="text-border">•</span>
            <Link href="/admin" className="hover:text-ink transition-colors text-muted-foreground/60">
              Admin Portal
            </Link>
          </div>
        </div>
      </Container>
    </footer>
  )
}
