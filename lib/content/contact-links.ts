import type { CompanySettings } from "@/lib/admin/validation/settings"

/**
 * Client-safe helpers for company contact details (no Zod, no server code), so
 * the footer, navigation and contact form can format links from the managed
 * settings without pulling validation schemas into the browser bundle.
 */
export type SiteSettings = CompanySettings

export function phoneHref(phone: string): string {
  return `tel:${phone.replace(/[^+\d]/g, "")}`
}

export function whatsappLink(settings: Pick<SiteSettings, "whatsappNumber" | "whatsappVerified">, text: string): string | null {
  if (!settings.whatsappVerified || !settings.whatsappNumber) return null
  return `https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent(text)}`
}

/** Non-empty phone numbers in display order. */
export function phoneList(settings: Pick<SiteSettings, "primaryPhone" | "secondaryPhone">): string[] {
  return [settings.primaryPhone, settings.secondaryPhone].filter((phone) => phone.trim() !== "")
}
