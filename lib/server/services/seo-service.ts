import "server-only"
import { and, eq, isNull, ne, sql } from "drizzle-orm"
import { getSeoPage, SEO_PAGES } from "@/lib/cms/registry"
import { seoInputSchema, seoWarnings, type SeoData, type SeoTargetType, type SeoWarning } from "@/lib/admin/validation/seo"
import { recordAudit } from "../audit"
import { CACHE_TAGS } from "../cache"
import { getDb } from "../db/client"
import { caseStudies, jobListings, seoRecords, services } from "../db/schema"
import { ActionError } from "../errors"
import { invalidatePublicContent } from "../public-cache"
import type { AdminContext } from "../auth/guards"
import { syncMediaUsages } from "./media-service"

type SeoRow = typeof seoRecords.$inferSelect

export interface SeoTarget {
  targetType: SeoTargetType
  targetKey: string
  title: string
  route: string
  important: boolean
  record: SeoRow | null
  warnings: SeoWarning[]
}

/** Every public route and published entity that carries managed SEO. */
export async function listSeoTargets(): Promise<SeoTarget[]> {
  const db = getDb()
  const [records, serviceRows, caseStudyRows, jobRows] = await Promise.all([
    db.select().from(seoRecords),
    db.select({ id: services.id, title: services.title, slug: services.slug, status: services.status }).from(services).where(isNull(services.deletedAt)),
    db.select({ id: caseStudies.id, title: caseStudies.title, slug: caseStudies.slug, status: caseStudies.status }).from(caseStudies).where(isNull(caseStudies.deletedAt)),
    db.select({ id: jobListings.id, title: jobListings.title, slug: jobListings.slug, status: jobListings.status }).from(jobListings).where(isNull(jobListings.deletedAt)),
  ])
  const find = (type: SeoTargetType, key: string) => records.find((record) => record.targetType === type && record.targetKey === key) ?? null
  const build = (targetType: SeoTargetType, targetKey: string, title: string, route: string, important: boolean): SeoTarget => {
    const record = find(targetType, targetKey)
    return {
      targetType,
      targetKey,
      title,
      route,
      important,
      record,
      warnings: seoWarnings({ metaTitle: record?.metaTitle ?? "", metaDescription: record?.metaDescription ?? "", robotsIndex: record?.robotsIndex ?? true }, important),
    }
  }
  return [
    ...SEO_PAGES.map((page) => build("page", page.key, page.title, page.route, page.important)),
    ...serviceRows.map((row) => build("service", row.id, row.title, `/services/${row.slug}`, false)),
    ...caseStudyRows.map((row) => build("case_study", row.id, row.title, `/case-studies/${row.slug}`, false)),
    ...jobRows.map((row) => build("job", row.id, row.title, `/careers/${row.slug}`, false)),
  ]
}

export async function getSeoRecord(targetType: SeoTargetType, targetKey: string): Promise<SeoRow | null> {
  const [row] = await getDb().select().from(seoRecords).where(and(eq(seoRecords.targetType, targetType), eq(seoRecords.targetKey, targetKey)))
  return row ?? null
}

async function assertTargetExists(targetType: SeoTargetType, targetKey: string): Promise<{ important: boolean }> {
  if (targetType === "page") {
    const page = getSeoPage(targetKey)
    if (!page) throw new ActionError("not_found", "Unknown page.")
    return { important: page.important }
  }
  const table = targetType === "service" ? services : targetType === "case_study" ? caseStudies : jobListings
  const [row] = await getDb().select({ id: table.id }).from(table).where(and(eq(table.id, targetKey), isNull(table.deletedAt)))
  if (!row) throw new ActionError("not_found", "This item no longer exists.")
  return { important: false }
}

export async function saveSeo(admin: AdminContext, input: SeoData): Promise<{ warnings: SeoWarning[]; duplicateTitle: boolean }> {
  const data = seoInputSchema.parse(input)
  const { important } = await assertTargetExists(data.targetType, data.targetKey)
  if (important && !data.robotsIndex && !data.confirmNoindex) {
    throw new ActionError("invalid", "Confirm that this primary page should be hidden from search engines.", {
      robotsIndex: ["Tick the confirmation to apply noindex to a primary page."],
    })
  }
  const values = {
    metaTitle: data.metaTitle,
    metaDescription: data.metaDescription,
    canonicalUrl: data.canonicalUrl,
    ogTitle: data.ogTitle,
    ogDescription: data.ogDescription,
    ogImageId: data.ogImageId,
    robotsIndex: data.robotsIndex,
    robotsFollow: data.robotsFollow,
    structuredData: data.structuredData.trim() ? (JSON.parse(data.structuredData) as Record<string, unknown>) : null,
    updatedAt: new Date(),
    updatedById: admin.user.id,
  }
  const db = getDb()
  const duplicate = data.metaTitle
    ? await db
        .select({ id: seoRecords.id })
        .from(seoRecords)
        .where(and(sql`lower(${seoRecords.metaTitle}) = lower(${data.metaTitle})`, ne(seoRecords.targetKey, data.targetKey)))
        .limit(1)
    : []

  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(seoRecords)
      .where(and(eq(seoRecords.targetType, data.targetType), eq(seoRecords.targetKey, data.targetKey)))
      .for("update")
    let recordId: string
    if (existing) {
      await tx.update(seoRecords).set(values).where(eq(seoRecords.id, existing.id))
      recordId = existing.id
    } else {
      const [row] = await tx.insert(seoRecords).values({ targetType: data.targetType, targetKey: data.targetKey, ...values }).returning({ id: seoRecords.id })
      recordId = row.id
    }
    await syncMediaUsages(tx, "seo", recordId, data.ogImageId ? [{ value: data.ogImageId, field: "ogImage", label: `SEO › ${data.targetType}:${data.targetKey}` }] : [])
    const changed = existing ? (Object.keys(values) as (keyof typeof values)[]).filter((key) => key !== "updatedAt" && key !== "updatedById" && JSON.stringify(existing[key]) !== JSON.stringify(values[key])) : ["created"]
    await recordAudit(tx, {
      actor: admin.actor,
      action: "seo.updated",
      entityType: "seo",
      entityId: `${data.targetType}:${data.targetKey}`,
      summary: `Updated SEO for ${data.targetType} ${data.targetType === "page" ? data.targetKey : ""}`.trim() + `: ${changed.join(", ")}`,
      metadata: { fields: changed, robotsIndex: data.robotsIndex, robotsFollow: data.robotsFollow },
    })
  })
  await invalidatePublicContent([CACHE_TAGS.seo])
  return { warnings: seoWarnings(data, important), duplicateTitle: duplicate.length > 0 }
}

/** Public read of one SEO record (null when none is managed). */
export async function readSeoForPublic(targetType: SeoTargetType, targetKey: string) {
  const row = await getSeoRecord(targetType, targetKey)
  if (!row) return null
  return {
    metaTitle: row.metaTitle,
    metaDescription: row.metaDescription,
    canonicalUrl: row.canonicalUrl,
    ogTitle: row.ogTitle,
    ogDescription: row.ogDescription,
    ogImageId: row.ogImageId,
    robotsIndex: row.robotsIndex,
    robotsFollow: row.robotsFollow,
    structuredData: row.structuredData,
  }
}
export type PublicSeo = NonNullable<Awaited<ReturnType<typeof readSeoForPublic>>>
