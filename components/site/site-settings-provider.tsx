"use client"

import * as React from "react"
import type { SiteSettings } from "@/lib/content/contact-links"

const SiteSettingsContext = React.createContext<SiteSettings | null>(null)

/**
 * Makes the published company settings (contact details, social links, legal
 * links) available to client components. The value is read on the server from
 * the cached settings, so there is exactly one source for contact details.
 */
export function SiteSettingsProvider({ value, children }: { value: SiteSettings; children: React.ReactNode }) {
  return <SiteSettingsContext value={value}>{children}</SiteSettingsContext>
}

export function useSiteSettings(): SiteSettings {
  const value = React.useContext(SiteSettingsContext)
  if (!value) throw new Error("useSiteSettings must be used inside <SiteSettingsProvider>.")
  return value
}
