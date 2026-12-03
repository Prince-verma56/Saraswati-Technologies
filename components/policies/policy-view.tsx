import * as React from "react"
import Link from "next/link"
import { PolicyDoc, POLICIES } from "./policy-data"
import { COMPANY_CONTACT_DETAILS } from "@/content/footer"
import { Container } from "@/components/layout/container"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { PageFeedback } from "@/components/content/page-feedback"
import {
  FileText,
  ShieldCheck,
  ArrowRight,
  Mail,
} from "lucide-react"

interface PolicyViewProps {
  policy: PolicyDoc
  /** Support e-mail from Company Settings. */
  supportEmail?: string
}

export function PolicyView({ policy, supportEmail = COMPANY_CONTACT_DETAILS.email }: PolicyViewProps) {
  const policyList = Object.values(POLICIES)

  return (
    <div className="w-full py-12 sm:py-16 bg-background text-left">
      <Container>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Sidebar: Sticky Policy Switcher */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
            <div className="p-5 sm:p-6 rounded-3xl bg-white border border-border/80 shadow-2xs space-y-4">
              <div className="flex items-center gap-2 border-b border-border/60 pb-3">
                <FileText className="size-4 text-primary" />
                <h3 className="text-sm font-bold text-ink">Legal & Compliance Docs</h3>
              </div>

              <nav className="space-y-1.5 text-xs">
                {policyList.map((item) => {
                  const isActive = item.slug === policy.slug
                  return (
                    <Link
                      key={item.slug}
                      href={`/policies/${item.slug}`}
                      className={`block px-3.5 py-2.5 rounded-xl font-semibold transition-all ${
                        isActive
                          ? "bg-primary text-white shadow-2xs"
                          : "text-muted-foreground hover:bg-surface-soft hover:text-ink"
                      }`}
                    >
                      {item.title}
                    </Link>
                  )
                })}
              </nav>

              <div className="pt-3 border-t border-border/60 text-[11px] text-muted-foreground space-y-1">
                <p>
                  <strong className="text-ink">Entity:</strong> Saraswati Technologies
                </p>
                <p>Sri Ganganagar, Rajasthan, India</p>
                <p>Effective: {policy.effectiveDate}</p>
              </div>
            </div>

            {/* Support Desk Box */}
            <div className="p-5 rounded-2xl bg-surface-soft border border-border/70 text-xs space-y-2">
              <span className="font-bold text-ink block">Legal or Billing Query?</span>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Our administrative desk can clarify technical terms, NCL licensing, or GST documentation.
              </p>
              <a
                href={`mailto:${supportEmail}`}
                className="text-primary font-bold hover:underline inline-flex items-center gap-1 text-[11px]"
              >
                <Mail className="size-3" />
                <span>{supportEmail}</span>
              </a>
            </div>
          </aside>

          {/* Right Content: Policy Document Prose */}
          <article className="lg:col-span-8 p-6 sm:p-10 rounded-3xl bg-white border border-border/80 shadow-xs space-y-8">
            <div className="space-y-2 border-b border-border/70 pb-6">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-[11px] font-medium">
                  Official Policy Document
                </Badge>
                <span className="text-[11px] text-muted-foreground">
                  Effective: {policy.effectiveDate}
                </span>
              </div>
              <h1 data-motion="contentCrossfade" className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-ink tracking-tight">
                {policy.title}
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {policy.subtitle}
              </p>
            </div>

            <div className="space-y-8 text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {policy.sections.map((section, idx) => (
                <div key={idx} className="space-y-3">
                  <h2 className="text-base sm:text-lg font-bold text-ink tracking-tight">
                    {section.heading}
                  </h2>
                  {section.paragraphs.map((p, pIdx) => (
                    <p key={pIdx} className="leading-relaxed">
                      {p}
                    </p>
                  ))}
                </div>
              ))}
            </div>

            {/* Bottom Disclaimer Footer */}
            <div className="pt-6 border-t border-border/70 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-2 text-muted-foreground">
                <ShieldCheck className="size-4 text-emerald-600" />
                <span>Governed by statutory laws of India (Rajasthan Jurisdiction)</span>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="text-xs font-semibold gap-1.5"
                render={<Link href="/contact" />}
              >
                <span>Inquire With Legal Desk</span>
                <ArrowRight className="size-3.5" />
              </Button>
            </div>
          </article>
        </div>
        <div className="mt-8">
          <PageFeedback question="Was this information helpful?" />
        </div>
      </Container>
    </div>
  )
}
