import * as React from "react"
import { MapPin, Phone, Mail, Clock, AlertCircle } from "lucide-react"
import { BusinessRegistration } from "@/components/site/business-registration"
import { WhatsAppMark } from "@/components/site/whatsapp-mark"
import { PostalAddress } from "@/components/site/postal-address"
import { contactPage } from "@/lib/cms/pages/site-pages"
import type { PageContent } from "@/lib/cms/define"
import type { PublicBusinessIdentity } from "@/lib/admin/validation/business-identity"
import { phoneHref, phoneList, whatsappLink, type SiteSettings } from "@/lib/content/contact-links"

type ContactContent = PageContent<typeof contactPage>["sections"]

const PHONE_LABELS = ["Primary", "Secondary"]

/**
 * Contact channels. Phone numbers, e-mail, address and hours come from Company
 * Settings; the introduction and escalation note come from the Contact page
 * content (both managed in the admin panel).
 */
export function ContactDetails({
  settings,
  intro,
  escalation,
  identity,
}: {
  settings: Pick<SiteSettings, "primaryPhone" | "secondaryPhone" | "supportEmail" | "address" | "businessHours" | "whatsappNumber" | "whatsappVerified">
  intro: ContactContent["intro"]["data"]
  escalation: ContactContent["escalation"] | null
  identity?: PublicBusinessIdentity
}) {
  const phones = phoneList(settings)
  const whatsapp = whatsappLink(settings, "Hello Saraswati Technologies, I would like to discuss an SAP requirement.")
  return (
    <div className="space-y-6 text-left">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2">
          <span className="text-xs font-bold tracking-widest text-primary uppercase">{intro.eyebrow}</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-ink tracking-tight">{intro.heading}</h1>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{intro.description}</p>
      </div>

      <div className="space-y-4 pt-2">
        {/* Phone Numbers */}
        <div className="p-4 rounded-2xl bg-white border border-border/80 shadow-2xs space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-ink">
            <Phone className="size-4 text-primary" />
            <span>Direct Engineering & Support Lines</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
            {phones.map((phone, index) => (
              <a
                key={phone}
                href={phoneHref(phone)}
                className="p-2.5 rounded-xl bg-surface hover:bg-surface-soft border border-border/60 font-semibold text-primary transition-colors flex items-center justify-between"
              >
                <span>{phone}</span>
                <span className="text-[10px] text-muted-foreground">{PHONE_LABELS[index]}</span>
              </a>
            ))}
          </div>

          {/* WhatsApp uses the same support line. Hidden entirely when no
              verified number is configured, rather than linking nowhere. */}
          {whatsapp && (
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-[#25D366]/30 bg-[#25D366]/[0.07] p-2.5 text-xs font-semibold text-[#128C4A] transition-colors hover:bg-[#25D366]/[0.13] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366]"
            >
              <span className="flex items-center gap-2">
                <WhatsAppMark className="size-4 shrink-0 text-[#25D366]" />
                Chat on WhatsApp
              </span>
              <span className="text-[10px] font-medium text-muted-foreground">Opens in a new tab</span>
            </a>
          )}
        </div>

        {/* Email */}
        <div className="p-4 rounded-2xl bg-white border border-border/80 shadow-2xs space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-ink">
            <Mail className="size-4 text-primary" />
            <span>Official Email Address</span>
          </div>
          <a
            href={`mailto:${settings.supportEmail}`}
            className="block p-2.5 rounded-xl bg-surface hover:bg-surface-soft border border-border/60 text-xs font-semibold text-primary transition-colors"
          >
            {settings.supportEmail}
          </a>
        </div>

        {/* Facility Address */}
        <div className="p-4 rounded-2xl bg-white border border-border/80 shadow-2xs space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-ink">
            <MapPin className="size-4 text-primary" />
            <span>Headquarters & NOC Facility</span>
          </div>
          <PostalAddress value={settings.address} className="block text-xs text-muted-foreground leading-relaxed pl-6" />
        </div>

        {/* Business registration — rendered only once approved for publication. */}
        {identity?.hasPublishedIdentifiers && (
          <div className="p-4 rounded-2xl bg-white border border-border/80 shadow-2xs">
            <BusinessRegistration identity={identity} />
          </div>
        )}

        {/* Timings */}
        <div className="p-4 rounded-2xl bg-white border border-border/80 shadow-2xs flex items-center gap-3">
          <div className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Clock className="size-4" />
          </div>
          <div className="text-xs">
            <span className="font-bold text-ink block">Operational Timings</span>
            <span className="text-muted-foreground">{settings.businessHours}</span>
          </div>
        </div>

        {/* Emergency Escalation Note */}
        {escalation?.visible && (
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3">
            <AlertCircle className="size-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-950 space-y-0.5">
              <p className="font-bold">{escalation.data.title}</p>
              <p className="text-[11px] text-amber-900/90 leading-relaxed">{escalation.data.text}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
