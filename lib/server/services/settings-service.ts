import "server-only"
import { eq, sql } from "drizzle-orm"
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

type SettingsKey = "company" | "system"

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
  await syncMediaUsages(executor, "settings", "company", [
    ...(company.logo ? [{ value: company.logo, field: "logo", label: "Company settings › Logo" }] : []),
  ])
}

async function writeDocument(admin: AdminContext, key: SettingsKey, data: Record<string, unknown>, expectedVersion: number, label: string): Promise<void> {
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
      metadata: { fields },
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
