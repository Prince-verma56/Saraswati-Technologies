import "server-only"
import { eq, sql } from "drizzle-orm"
import { analyticsSettingsSchema, DEFAULT_ANALYTICS_SETTINGS, type AnalyticsSettings } from "@/lib/admin/validation/analytics"
import { commerceSettingsSchema, DEFAULT_COMMERCE_SETTINGS, type CommerceSettings } from "@/lib/admin/validation/commerce"
import {
  businessIdentitySchema,
  DEFAULT_BUSINESS_IDENTITY,
  type BusinessIdentity,
} from "@/lib/admin/validation/business-identity"
import {
  companySettingsSchema,
  DEFAULT_COMPANY_SETTINGS,
  DEFAULT_SYSTEM_SETTINGS,
  systemSettingsSchema,
  type CompanySettings,
  type SystemSettings,
} from "@/lib/admin/validation/settings"
import { recordAudit } from "../audit"
import { CACHE_TAGS } from "../cache"
import { getDb, type Executor } from "../db/client"
import { siteSettings } from "../db/schema"
import { ActionError } from "../errors"
import { invalidatePublicContent } from "../public-cache"
import type { AdminContext } from "../auth/guards"
import { syncMediaUsages } from "./media-service"

type SettingsKey = "company" | "system" | "business" | "commerce" | "analytics"

async function readDocument(key: SettingsKey) {
  const [row] = await getDb().select().from(siteSettings).where(eq(siteSettings.key, key))
  return row ?? null
}

/** Stored values merged over the verified defaults, so new fields never break old rows. */
export async function readCompanySettings(): Promise<CompanySettings & { version: number; updatedAt: string | null }> {
  const row = await readDocument("company")
  const parsed = companySettingsSchema.safeParse({ ...DEFAULT_COMPANY_SETTINGS, ...(row?.data ?? {}) })
  if (row && !parsed.success) console.warn("[settings] stored company settings are invalid; using defaults")
  return { ...(parsed.success ? parsed.data : DEFAULT_COMPANY_SETTINGS), version: row?.version ?? 0, updatedAt: row?.updatedAt.toISOString() ?? null }
}

/**
 * Registration identifiers and their review state. Stored as its own settings
 * document rather than inside the company record, so it can carry its own
 * permission and its own audit action.
 */
export async function readBusinessIdentity(): Promise<BusinessIdentity & { version: number; updatedAt: string | null; updatedById: string | null }> {
  const row = await readDocument("business")
  const parsed = businessIdentitySchema.safeParse({ ...DEFAULT_BUSINESS_IDENTITY, ...(row?.data ?? {}) })
  if (row && !parsed.success) console.warn("[settings] stored business identity is invalid; using defaults")
  return {
    ...(parsed.success ? parsed.data : DEFAULT_BUSINESS_IDENTITY),
    version: row?.version ?? 0,
    updatedAt: row?.updatedAt.toISOString() ?? null,
    updatedById: row?.updatedById ?? null,
  }
}

/**
 * Saves the identifiers. The audit entry names the fields that changed and
 * records the verification state and public visibility on both sides of the
 * change, so a later reader can see who published an identifier and when. The
 * internal note is deliberately not copied into the trail.
 */
export async function updateBusinessIdentity(admin: AdminContext, input: BusinessIdentity, expectedVersion: number): Promise<void> {
  const data = businessIdentitySchema.parse(input)
  const before = await readBusinessIdentity()
  await writeDocument(admin, "business", data, expectedVersion, "business registration & legal identity", {
    previous: {
      verificationStatus: before.verificationStatus,
      gstinPublic: before.gstinPublic,
      udyamPublic: before.udyamPublic,
      lastVerifiedAt: before.lastVerifiedAt,
    },
    next: {
      verificationStatus: data.verificationStatus,
      gstinPublic: data.gstinPublic,
      udyamPublic: data.udyamPublic,
      lastVerifiedAt: data.lastVerifiedAt,
    },
  })
  await invalidatePublicContent([CACHE_TAGS.settings])
}

/** Tax defaults and display currencies. Drives every price shown on the site. */
export async function readCommerceSettings(): Promise<CommerceSettings & { version: number }> {
  const row = await readDocument("commerce")
  const parsed = commerceSettingsSchema.safeParse({ ...DEFAULT_COMMERCE_SETTINGS, ...(row?.data ?? {}) })
  if (row && !parsed.success) console.warn("[settings] stored commerce settings are invalid; using defaults")
  return { ...(parsed.success ? parsed.data : DEFAULT_COMMERCE_SETTINGS), version: row?.version ?? 0 }
}

export async function updateCommerceSettings(admin: AdminContext, input: CommerceSettings, expectedVersion: number): Promise<void> {
  const data = commerceSettingsSchema.parse(input)
  await writeDocument(admin, "commerce", data, expectedVersion, "pricing & tax settings", {
    defaultTaxRatePercent: data.defaultTaxRatePercent,
    defaultTaxInclusive: data.defaultTaxInclusive,
  })
  // Prices render from these, so both the settings and the pricing caches go.
  await invalidatePublicContent([CACHE_TAGS.settings, CACHE_TAGS.productPricing])
}

export async function readSystemSettings(): Promise<SystemSettings> {
  const row = await readDocument("system")
  const parsed = systemSettingsSchema.safeParse({ ...DEFAULT_SYSTEM_SETTINGS, ...(row?.data ?? {}) })
  return parsed.success ? parsed.data : DEFAULT_SYSTEM_SETTINGS
}

export async function ensureSettingsRows(executor: Executor, mapImage: (value: string) => string = (value) => value): Promise<void> {
  const company = {
    ...DEFAULT_COMPANY_SETTINGS,
    logo: DEFAULT_COMPANY_SETTINGS.logo ? mapImage(DEFAULT_COMPANY_SETTINGS.logo) : null,
  }
  await executor.insert(siteSettings).values({ key: "company", data: company }).onConflictDoNothing()
  await executor.insert(siteSettings).values({ key: "system", data: DEFAULT_SYSTEM_SETTINGS }).onConflictDoNothing()
  await executor.insert(siteSettings).values({ key: "business", data: DEFAULT_BUSINESS_IDENTITY }).onConflictDoNothing()
  await executor.insert(siteSettings).values({ key: "commerce", data: DEFAULT_COMMERCE_SETTINGS }).onConflictDoNothing()
  await syncMediaUsages(executor, "settings", "company", [
    ...(company.logo ? [{ value: company.logo, field: "logo", label: "Company settings › Logo" }] : []),
  ])
}

async function writeDocument(
  admin: AdminContext,
  key: SettingsKey,
  data: Record<string, unknown>,
  expectedVersion: number,
  label: string,
  extraMetadata: Record<string, unknown> = {}
): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [existing] = await tx.select().from(siteSettings).where(eq(siteSettings.key, key)).for("update")
    if (existing && existing.version !== expectedVersion) {
      throw new ActionError("conflict", "These settings were changed by someone else after you opened them. Reload to continue.")
    }
    const before = (existing?.data ?? {}) as Record<string, unknown>
    if (existing) {
      await tx.update(siteSettings).set({ data, version: sql`${siteSettings.version} + 1`, updatedAt: new Date(), updatedById: admin.user.id }).where(eq(siteSettings.key, key))
    } else {
      await tx.insert(siteSettings).values({ key, data, updatedById: admin.user.id })
    }
    const fields = Object.keys(data).filter((field) => JSON.stringify(before[field]) !== JSON.stringify(data[field]))
    await recordAudit(tx, {
      actor: admin.actor,
      action: `settings.${key}_updated`,
      entityType: "settings",
      entityId: key,
      summary: `Updated ${label}: ${fields.join(", ") || "no changes"}`,
      metadata: { fields, ...extraMetadata },
    })
  })
}

export async function updateCompanySettings(admin: AdminContext, input: CompanySettings, expectedVersion: number): Promise<void> {
  const data = companySettingsSchema.parse(input)
  await getDb().transaction(async (tx) => {
    const [existing] = await tx.select().from(siteSettings).where(eq(siteSettings.key, "company")).for("update")
    if (existing && existing.version !== expectedVersion) {
      throw new ActionError("conflict", "These settings were changed by someone else after you opened them. Reload to continue.")
    }
    const before = (existing?.data ?? {}) as Record<string, unknown>
    if (existing) {
      await tx.update(siteSettings).set({ data, version: sql`${siteSettings.version} + 1`, updatedAt: new Date(), updatedById: admin.user.id }).where(eq(siteSettings.key, "company"))
    } else {
      await tx.insert(siteSettings).values({ key: "company", data, updatedById: admin.user.id })
    }
    await syncMediaUsages(tx, "settings", "company", [
      ...(data.logo ? [{ value: data.logo, field: "logo", label: "Company settings › Logo" }] : []),
      ...(data.secondaryLogo ? [{ value: data.secondaryLogo, field: "secondaryLogo", label: "Company settings › Secondary logo" }] : []),
    ])
    const fields = Object.keys(data).filter((field) => JSON.stringify(before[field]) !== JSON.stringify(data[field as keyof CompanySettings]))
    await recordAudit(tx, {
      actor: admin.actor,
      action: "settings.company_updated",
      entityType: "settings",
      entityId: "company",
      summary: `Updated company & contact settings: ${fields.join(", ") || "no changes"}`,
      metadata: { fields },
    })
  })
  await invalidatePublicContent([CACHE_TAGS.settings])
}

export async function updateSystemSettings(admin: AdminContext, input: SystemSettings, expectedVersion: number): Promise<void> {
  const data = systemSettingsSchema.parse(input)
  await writeDocument(admin, "system", data, expectedVersion, "system settings")
  await invalidatePublicContent([CACHE_TAGS.settings, CACHE_TAGS.jobs])
}

export async function readSystemSettingsVersion(): Promise<number> {
  return (await readDocument("system"))?.version ?? 0
}

/**
 * Analytics behaviour: what is collected, from whom, and for how long.
 *
 * Read on nearly every ingested batch, so it is cached briefly rather than
 * queried per event — a settings read per beacon would make the settings the
 * most expensive part of analytics. The window is short enough that switching
 * tracking off takes effect within seconds.
 */
let analyticsCache: { at: number; value: AnalyticsSettings & { version: number } } | null = null
const ANALYTICS_CACHE_MS = 10_000

export async function readAnalyticsSettings(): Promise<AnalyticsSettings & { version: number }> {
  if (analyticsCache && Date.now() - analyticsCache.at < ANALYTICS_CACHE_MS) return analyticsCache.value
  const row = await readDocument("analytics")
  const parsed = analyticsSettingsSchema.safeParse({ ...DEFAULT_ANALYTICS_SETTINGS, ...(row?.data ?? {}) })
  if (row && !parsed.success) console.warn("[settings] stored analytics settings are invalid; using defaults")
  const value = { ...(parsed.success ? parsed.data : DEFAULT_ANALYTICS_SETTINGS), version: row?.version ?? 0 }
  analyticsCache = { at: Date.now(), value }
  return value
}

export async function updateAnalyticsSettings(
  admin: AdminContext,
  input: AnalyticsSettings,
  expectedVersion: number
): Promise<void> {
  const data = analyticsSettingsSchema.parse(input)
  await writeDocument(admin, "analytics", data, expectedVersion, "analytics settings", {
    enabled: data.enabled,
    consentRequired: data.consentRequired,
    rawRetentionDays: data.rawRetentionDays,
  })
  // Privacy switches must not wait out a cache.
  analyticsCache = null
}

/** Drops the cached settings (tests, and immediately after a write). */
export function clearAnalyticsSettingsCache(): void {
  analyticsCache = null
}
