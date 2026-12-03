import "server-only"
import { and, count, desc, eq, isNull, lt, sql } from "drizzle-orm"
import { getDb } from "../db/client"
import { caseStudies, enquiries, jobListings, mediaAssets, mediaUsages, services } from "../db/schema"
import { enquiryReference } from "@/lib/admin/validation/enquiry"
import { can, type AdminContext } from "../auth/guards"
import { recentActivity } from "./audit-service"
import { countActiveJobs } from "./job-service"
import { countPublishedPages, listPages } from "./page-service"
import { readSystemSettings } from "./settings-service"
import { countAdministrators, pendingRecoveryRequests } from "./user-service"
import { enquiryMetrics, enquiryWeeklyTrend } from "./enquiry-service"

export interface AttentionItem {
  label: string
  detail: string
  href: string
  tone: "warning" | "info"
}

/**
 * Every figure on the dashboard is a live database query, scoped to what the
 * signed-in administrator may see. Nothing is estimated or sample data.
 */
export async function getDashboard(admin: AdminContext) {
  const db = getDb()
  const canEnquiries = can(admin, "enquiries.view")
  const canContent = can(admin, "content.view")
  const canServices = can(admin, "services.view")
  const canCaseStudies = can(admin, "case_studies.view")
  const canUsers = can(admin, "users.view")
  const canAudit = can(admin, "audit_logs.view")
  const system = await readSystemSettings()
  const careersEnabled = system.careersEnabled && can(admin, "careers.view")

  const [
    publishedPages,
    serviceCounts,
    caseStudyCounts,
    enquiryCounts,
    activeJobs,
    admins,
    recentEnquiries,
    recentServices,
    activity,
    contentActivity,
    trend,
    pages,
    missingAlt,
    expiredJobs,
    recovery,
  ] = await Promise.all([
    canContent ? countPublishedPages() : null,
    canServices ? db.select({ status: services.status, value: count() }).from(services).where(isNull(services.deletedAt)).groupBy(services.status) : null,
    canCaseStudies ? db.select({ status: caseStudies.status, value: count() }).from(caseStudies).where(isNull(caseStudies.deletedAt)).groupBy(caseStudies.status) : null,
    canEnquiries ? enquiryMetrics() : null,
    careersEnabled ? countActiveJobs() : null,
    canUsers ? countAdministrators() : null,
    canEnquiries
      ? db
          .select({ id: enquiries.id, serial: enquiries.serial, fullName: enquiries.fullName, company: enquiries.company, interest: enquiries.interest, status: enquiries.status, createdAt: enquiries.createdAt })
          .from(enquiries)
          .orderBy(desc(enquiries.createdAt))
          .limit(6)
      : null,
    canServices
      ? db
          .select({ id: services.id, title: services.title, status: services.status, coverImageId: services.coverImageId, updatedAt: services.updatedAt })
          .from(services)
          .where(isNull(services.deletedAt))
          .orderBy(desc(services.updatedAt))
          .limit(5)
      : null,
    canAudit ? recentActivity(8) : null,
    canContent || canServices || canCaseStudies ? recentActivity(6, ["content", "service", "case_study", "job", "seo", "media"]) : null,
    canEnquiries ? enquiryWeeklyTrend(8) : null,
    canContent ? listPages() : null,
    can(admin, "media.view")
      ? db
          .select({ value: sql<number>`count(distinct ${mediaAssets.id})::int` })
          .from(mediaAssets)
          .innerJoin(mediaUsages, eq(mediaUsages.mediaId, mediaAssets.id))
          .where(eq(mediaAssets.altText, ""))
      : null,
    careersEnabled
      ? db.select({ value: count() }).from(jobListings).where(and(eq(jobListings.status, "published"), isNull(jobListings.deletedAt), lt(jobListings.deadline, sql`current_date`)))
      : null,
    admin.isSuperAdmin ? pendingRecoveryRequests() : null,
  ])

  const byStatus = (rows: { status: string; value: number }[] | null, status: string) => rows?.find((row) => row.status === status)?.value ?? 0

  const attention: AttentionItem[] = []
  for (const request of recovery ?? []) {
    attention.push({ label: `Password recovery requested by ${request.name}`, detail: request.email, href: `/admin/users/${request.userId}`, tone: "warning" })
  }
  if (enquiryCounts && enquiryCounts.new > 0) {
    attention.push({ label: `${enquiryCounts.new} new enquir${enquiryCounts.new === 1 ? "y" : "ies"} awaiting a response`, detail: "Open and assign a status", href: "/admin/enquiries?status=new", tone: "warning" })
  }
  for (const page of pages ?? []) {
    if (page.hasUnpublishedChanges && page.status === "published") {
      attention.push({ label: `${page.title} has unpublished changes`, detail: "Review and publish, or discard the draft", href: `/admin/content/${page.key}`, tone: "info" })
    }
  }
  const missingAltCount = missingAlt?.[0]?.value ?? 0
  if (missingAltCount > 0) {
    attention.push({ label: `${missingAltCount} image${missingAltCount === 1 ? "" : "s"} in use without alt text`, detail: "Accessibility: describe each image", href: "/admin/media?missingAlt=1", tone: "warning" })
  }
  const expired = expiredJobs?.[0]?.value ?? 0
  if (expired > 0) {
    attention.push({ label: `${expired} published job${expired === 1 ? "" : "s"} past the deadline`, detail: "Hidden publicly — close or update them", href: "/admin/careers?status=published", tone: "info" })
  }

  /** Real per-group publishing state for the "publishing health" widget. */
  const pagesSummary = pages
    ? {
        total: pages.length,
        published: pages.filter((page) => page.status === "published").length,
        groups: (["Main pages", "Listings", "Legal"] as const).map((group) => ({
          group,
          total: pages.filter((page) => page.group === group).length,
          published: pages.filter((page) => page.group === group && page.status === "published").length,
        })),
      }
    : null

  return {
    careersEnabled,
    pagesSummary,
    metrics: {
      publishedPages,
      activeServices: serviceCounts ? byStatus(serviceCounts, "published") : null,
      draftServices: serviceCounts ? byStatus(serviceCounts, "draft") : null,
      publishedCaseStudies: caseStudyCounts ? byStatus(caseStudyCounts, "published") : null,
      openEnquiries: enquiryCounts ? enquiryCounts.new + enquiryCounts.inProgress : null,
      newEnquiries: enquiryCounts?.new ?? null,
      enquiriesLastWeek: enquiryCounts?.lastWeek ?? null,
      activeJobs,
      administrators: admins?.total ?? null,
    },
    recentEnquiries: recentEnquiries?.map((row) => ({ ...row, reference: enquiryReference(row.serial), createdAt: row.createdAt.toISOString() })) ?? null,
    recentServices: recentServices?.map((row) => ({ ...row, updatedAt: row.updatedAt.toISOString() })) ?? null,
    activity,
    contentActivity,
    trend,
    attention,
  }
}
