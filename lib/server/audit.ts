import "server-only"
import { auditLogs } from "./db/schema"
import type { Executor } from "./db/client"
import { getRequestMeta, type RequestMeta } from "./request-context"

export interface AuditActor {
  id: string | null
  email: string | null
}

export interface AuditEntry {
  actor: AuditActor | null
  action: string
  entityType: string
  entityId?: string | null
  /** Human-readable, non-sensitive description of what changed. */
  summary: string
  metadata?: Record<string, unknown>
  /** Supplied explicitly by callers outside a request (CLI); read from headers otherwise. */
  request?: RequestMeta
}

// Keys whose values must never be written to the audit trail.
const FORBIDDEN_KEY = /pass(word)?|secret|token|session|cookie|authori[sz]ation|api[-_]?key|message|body|note/i
const MAX_STRING = 300
const MAX_DEPTH = 3

function sanitize(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value ?? null
  if (typeof value === "string") return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…` : value
  if (typeof value === "number" || typeof value === "boolean") return value
  if (value instanceof Date) return value.toISOString()
  if (depth >= MAX_DEPTH) return "[truncated]"
  if (Array.isArray(value)) return value.slice(0, 50).map((item) => sanitize(item, depth + 1))
  if (typeof value === "object") {
    const output: Record<string, unknown> = {}
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      output[key] = FORBIDDEN_KEY.test(key) ? "[redacted]" : sanitize(entry, depth + 1)
    }
    return output
  }
  return String(value)
}

/** Redacts secrets and personal message content from audit metadata. Exported for tests. */
export function sanitizeAuditMetadata(metadata: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!metadata) return {}
  return sanitize(metadata) as Record<string, unknown>
}

/**
 * Appends one audit record. Pass the open transaction so the record commits or
 * rolls back together with the change it describes.
 */
export async function recordAudit(executor: Executor, entry: AuditEntry): Promise<void> {
  const request = entry.request ?? (await getRequestMeta())
  await executor.insert(auditLogs).values({
    actorId: entry.actor?.id ?? null,
    actorEmail: entry.actor?.email ?? null,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId ?? null,
    summary: entry.summary.slice(0, 500),
    metadata: sanitizeAuditMetadata(entry.metadata),
    ipAddress: request.ip,
    userAgent: request.userAgent,
  })
}

/** Lists the names of changed fields only — values are never copied into the log. */
export function changedFields<T extends Record<string, unknown>>(before: T, after: Partial<T>): string[] {
  return Object.keys(after).filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key as keyof T]))
}
