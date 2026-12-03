import { z } from "zod"
import { COMPANY_CONTACT_DETAILS } from "@/content/footer"
import { isSafeHref } from "@/lib/cms/fields"

/**
 * Company-wide information. One validated document feeds the footer, contact
 * page, CTA banners, mobile navigation and WhatsApp button, so contact details
 * are never duplicated inside individual pages.
 */
export const SOCIAL_PLATFORMS = ["linkedin", "youtube", "x", "facebook", "instagram"] as const
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number]

const phoneSchema = z
  .string()
  .trim()
  .max(30)
  .refine((value) => value === "" || /^\+?[\d\s()-]{7,}$/.test(value), "Use digits, spaces, dashes and an optional leading +.")

const httpsUrl = z
  .string()
  .trim()
  .max(300)
  .refine((value) => {
    try {
      return new URL(value).protocol === "https:"
    } catch {
      return false
    }
  }, "Use a full https:// address.")

export const companySettingsSchema = z.object({
  companyName: z.string().trim().min(2, "Enter the company name.").max(120),
  descriptor: z.string().trim().max(120),
  logo: z.string().max(500).nullable(),
  secondaryLogo: z.string().max(500).nullable(),
  foundedYear: z.string().trim().regex(/^\d{4}$/, "Use a four-digit year.").or(z.literal("")),
  shortDescription: z.string().trim().max(300),
  fullDescription: z.string().trim().max(2000),
  address: z.string().trim().min(5, "Enter the address.").max(300),
  primaryPhone: phoneSchema.refine((value) => value !== "", "Enter the primary phone."),
  secondaryPhone: phoneSchema,
  supportEmail: z.string().trim().toLowerCase().pipe(z.email("Enter a valid e-mail address.")),
  whatsappNumber: z
    .string()
    .trim()
    .regex(/^(\d{8,15})?$/, "International format digits only, e.g. 917014621884."),
  whatsappVerified: z.boolean(),
  businessHours: z.string().trim().min(2, "Enter business hours.").max(80),
  socialLinks: z
    .array(z.object({ platform: z.enum(SOCIAL_PLATFORMS), url: httpsUrl }))
    .max(8),
  footerCopyright: z.string().trim().max(160),
  legalLinks: z
    .array(
      z.object({
        label: z.string().trim().min(1, "Enter a label.").max(60),
        href: z.string().trim().max(300).refine(isSafeHref, "Use a site path or https:// link."),
      })
    )
    .max(8),
})
export type CompanySettings = z.infer<typeof companySettingsSchema>

const SOCIAL_FROM_LABEL: Record<string, SocialPlatform> = { LinkedIn: "linkedin", YouTube: "youtube", "X (Twitter)": "x" }

/** Verified values currently shipped in content/footer.ts and the footer component. */
export const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  companyName: COMPANY_CONTACT_DETAILS.name,
  descriptor: COMPANY_CONTACT_DETAILS.descriptor,
  logo: "/logos/SaraswatiTechLogo.png",
  secondaryLogo: null,
  foundedYear: COMPANY_CONTACT_DETAILS.foundedYear,
  shortDescription: `Enterprise-grade SAP hosting, remote server access, implementation, upgrades, and 24x7 managed technical Basis support services since ${COMPANY_CONTACT_DETAILS.foundedYear}.`,
  fullDescription: "",
  address: COMPANY_CONTACT_DETAILS.address,
  primaryPhone: COMPANY_CONTACT_DETAILS.phones[0],
  secondaryPhone: COMPANY_CONTACT_DETAILS.phones[1] ?? "",
  supportEmail: COMPANY_CONTACT_DETAILS.email,
  whatsappNumber: COMPANY_CONTACT_DETAILS.phones[0].replace(/\D/g, ""),
  whatsappVerified: true,
  businessHours: COMPANY_CONTACT_DETAILS.timings,
  socialLinks: COMPANY_CONTACT_DETAILS.socialLinks.flatMap((link) =>
    SOCIAL_FROM_LABEL[link.label] ? [{ platform: SOCIAL_FROM_LABEL[link.label], url: link.href }] : []
  ),
  footerCopyright: "© 2026 Saraswati Technologies. All rights reserved.",
  legalLinks: [
    { label: "Privacy Policy", href: "/policies/privacy-policy" },
    { label: "Terms & Conditions", href: "/policies/terms-and-conditions" },
    { label: "Legal Disclaimer", href: "/policies/disclaimer" },
  ],
}

export const systemSettingsSchema = z.object({
  /** Careers is opt-in: no job content exists yet, so the module starts disabled. */
  careersEnabled: z.boolean(),
  /** Accept new contact-form enquiries (turn off only during incidents). */
  enquiriesEnabled: z.boolean(),
})
export type SystemSettings = z.infer<typeof systemSettingsSchema>

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  careersEnabled: false,
  enquiriesEnabled: true,
}

/** Normalised tel: link for a display phone number. */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^+\d]/g, "")}`
}

export function whatsappHref(settings: Pick<CompanySettings, "whatsappNumber" | "whatsappVerified">, text: string): string | null {
  if (!settings.whatsappVerified || !settings.whatsappNumber) return null
  return `https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent(text)}`
}
