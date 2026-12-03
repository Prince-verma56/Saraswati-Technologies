"use server"

import { and, desc, eq, ilike, isNull, or } from "drizzle-orm"
import { z } from "zod"
import { enquiryReference } from "@/lib/admin/validation/enquiry"
import { PAGE_DEFINITIONS } from "@/lib/cms/registry"
import { adminAction, can } from "@/lib/server/auth/guards"
import { getDb } from "@/lib/server/db/client"
import { adminUsers, caseStudies, enquiries, jobListings, mediaAssets, services } from "@/lib/server/db/schema"
import { likeTerm } from "@/lib/server/services/editorial-shared"

export interface SearchResult {
  group: string
  title: string
  subtitle: string
  href: string
}

const schema = z.object({ q: z.string().trim().min(2).max(80) })

/**
 * Header search across admin modules. Each group is only queried when the
 * signed-in administrator may view that module, so results never leak
 * records from areas outside their role.
 */
export async function adminSearchAction(input: unknown) {
  return adminAction<typeof schema, SearchResult[]>({ schema, input }, async ({ admin, data }) => {
    const db = getDb()
    const term = likeTerm(data.q)
    const results: SearchResult[] = []
    const tasks: Promise<void>[] = []

    if (can(admin, "content.view")) {
      const needle = data.q.toLowerCase()
      for (const page of PAGE_DEFINITIONS.filter((item) => item.title.toLowerCase().includes(needle) || item.route.includes(needle)).slice(0, 4)) {
        results.push({ group: "Pages", title: page.title, subtitle: page.route, href: `/admin/content/${page.key}` })
      }
    }
    if (can(admin, "services.view")) {
      tasks.push(
        db.select({ id: services.id, title: services.title, slug: services.slug }).from(services).where(and(isNull(services.deletedAt), or(ilike(services.title, term), ilike(services.slug, term)))).limit(5)
          .then((rows) => void results.push(...rows.map((row) => ({ group: "Services", title: row.title, subtitle: `/services/${row.slug}`, href: `/admin/services/${row.id}` }))))
      )
    }
    if (can(admin, "case_studies.view")) {
      tasks.push(
        db.select({ id: caseStudies.id, title: caseStudies.title, industry: caseStudies.industry }).from(caseStudies).where(and(isNull(caseStudies.deletedAt), or(ilike(caseStudies.title, term), ilike(caseStudies.industry, term)))).limit(5)
          .then((rows) => void results.push(...rows.map((row) => ({ group: "Case studies", title: row.title, subtitle: row.industry, href: `/admin/case-studies/${row.id}` }))))
      )
    }
    if (can(admin, "careers.view")) {
      tasks.push(
        db.select({ id: jobListings.id, title: jobListings.title, location: jobListings.location }).from(jobListings).where(and(isNull(jobListings.deletedAt), ilike(jobListings.title, term))).limit(5)
          .then((rows) => void results.push(...rows.map((row) => ({ group: "Careers", title: row.title, subtitle: row.location, href: `/admin/careers/${row.id}` }))))
      )
    }
    if (can(admin, "enquiries.view")) {
      const serial = /^(enq-)?0*(\d{1,9})$/i.exec(data.q)?.[2]
      tasks.push(
        db
          .select({ id: enquiries.id, serial: enquiries.serial, fullName: enquiries.fullName, company: enquiries.company })
          .from(enquiries)
          .where(or(ilike(enquiries.fullName, term), ilike(enquiries.email, term), ilike(enquiries.company, term), ...(serial ? [eq(enquiries.serial, Number(serial))] : [])))
          .orderBy(desc(enquiries.createdAt))
          .limit(5)
          .then((rows) => void results.push(...rows.map((row) => ({ group: "Enquiries", title: `${enquiryReference(row.serial)} · ${row.fullName}`, subtitle: row.company, href: `/admin/enquiries/${row.id}` }))))
      )
    }
    if (can(admin, "media.view")) {
      tasks.push(
        db.select({ id: mediaAssets.id, name: mediaAssets.displayName, file: mediaAssets.fileName }).from(mediaAssets).where(or(ilike(mediaAssets.displayName, term), ilike(mediaAssets.altText, term))).limit(4)
          .then((rows) => void results.push(...rows.map((row) => ({ group: "Media", title: row.name, subtitle: row.file, href: `/admin/media?selected=${row.id}` }))))
      )
    }
    if (can(admin, "users.view")) {
      tasks.push(
        db.select({ id: adminUsers.id, name: adminUsers.name, email: adminUsers.email }).from(adminUsers).where(or(ilike(adminUsers.name, term), ilike(adminUsers.email, term))).limit(4)
          .then((rows) => void results.push(...rows.map((row) => ({ group: "Administrators", title: row.name, subtitle: row.email, href: `/admin/users/${row.id}` }))))
      )
    }
    await Promise.all(tasks)
    return { ok: true, data: results }
  })
}
