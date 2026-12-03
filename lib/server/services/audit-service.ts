import "server-only"
import { and, count, desc, eq, gte, ilike, like, lt, or, sql, type SQL } from "drizzle-orm"
import { recordAudit } from "../audit"
import { toCsv } from "../csv"
import { getDb } from "../db/client"
import { auditLogs } from "../db/schema"
import type { RequestMeta } from "../request-context"
import type { AdminContext } from "../auth/guards"
import { likeTerm } from "./editorial-shared"

export interface AuditFilters {
  q?: string
  /** Action family, e.g. "auth" matches auth.login, auth.logout … */
  area?: string
  entityType?: string
  from?: string
  to?: string
}

export const AUDIT_AREAS = ["auth", "admin", "role", "content", "service", "case_study", "job", "enquiry", "media", "seo", "settings"] as const

function conditions(filters: AuditFilters): SQL | undefined {
  const parts: SQL[] = []
  if (filters.q) parts.push(or(ilike(auditLogs.summary, likeTerm(filters.q)), ilike(auditLogs.actorEmail, likeTerm(filters.q)), ilike(auditLogs.action, likeTerm(filters.q)))!)
  if (filters.area && (AUDIT_AREAS as readonly string[]).includes(filters.area)) parts.push(like(auditLogs.action, `${filters.area}.%`))
  if (filters.entityType) parts.push(eq(auditLogs.entityType, filters.entityType))
  if (filters.from) parts.push(gte(auditLogs.occurredAt, new Date(`${filters.from}T00:00:00Z`)))
  if (filters.to) parts.push(lt(auditLogs.occurredAt, sql`${`${filters.to}T00:00:00Z`}::timestamptz + interval '1 day'`))
  return parts.length ? and(...parts) : undefined
}

export async function listAuditLogs(filters: AuditFilters, page: number, pageSize: number) {
  const db = getDb()
  const where = conditions(filters)
  const [rows, [{ total }]] = await Promise.all([
    db.select().from(auditLogs).where(where).orderBy(desc(auditLogs.occurredAt), desc(auditLogs.id)).limit(pageSize).offset((page - 1) * pageSize),
    db.select({ total: count() }).from(auditLogs).where(where),
  ])
  return { total, items: rows.map((row) => ({ ...row, occurredAt: row.occurredAt.toISOString() })) }
}

export async function recentActivity(limit = 8, areas?: string[]) {
  const where = areas?.length ? or(...areas.map((area) => like(auditLogs.action, `${area}.%`))) : undefined
  const rows = await getDb().select().from(auditLogs).where(where).orderBy(desc(auditLogs.occurredAt), desc(auditLogs.id)).limit(limit)
  return rows.map((row) => ({ ...row, occurredAt: row.occurredAt.toISOString() }))
}

export async function exportAuditCsv(admin: AdminContext, filters: AuditFilters, request: RequestMeta) {
  const rows = await getDb().select().from(auditLogs).where(conditions(filters)).orderBy(desc(auditLogs.occurredAt)).limit(50_000)
  const csv = toCsv(
    ["Time (UTC)", "Actor", "Action", "Entity type", "Entity id", "Summary", "IP address"],
    rows.map((row) => [row.occurredAt.toISOString(), row.actorEmail ?? "system", row.action, row.entityType, row.entityId ?? "", row.summary, row.ipAddress ?? ""])
  )
  await recordAudit(getDb(), {
    actor: admin.actor,
    action: "audit.exported",
    entityType: "audit_log",
    summary: `Exported ${rows.length} audit records`,
    metadata: { filters: { area: filters.area ?? null, from: filters.from ?? null, to: filters.to ?? null } },
    request,
  })
  return { csv, count: rows.length }
}
