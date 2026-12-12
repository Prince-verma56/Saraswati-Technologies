import "server-only"
import { and, desc, eq, max } from "drizzle-orm"
import { getDb, type Executor } from "../db/client"
import { contentRevisions } from "../db/schema"

export type RevisionEntity = "page" | "service" | "case_study" | "job" | "software_package" | "installation_document"

export interface RevisionSummary {
  id: string
  revision: number
  kind: string
  summary: string
  createdAt: string
  createdByName: string | null
}

/** Immutable snapshot, numbered per entity. Written on every publish and restore. */
export async function createRevision(
  tx: Executor,
  input: {
    entityType: RevisionEntity
    entityId: string
    kind: "publish" | "restore" | "unpublish"
    summary: string
    snapshot: Record<string, unknown>
    actor: { id: string; name: string }
  }
): Promise<number> {
  const [{ current }] = await tx
    .select({ current: max(contentRevisions.revision) })
    .from(contentRevisions)
    .where(and(eq(contentRevisions.entityType, input.entityType), eq(contentRevisions.entityId, input.entityId)))
  const revision = (current ?? 0) + 1
  await tx.insert(contentRevisions).values({
    entityType: input.entityType,
    entityId: input.entityId,
    revision,
    kind: input.kind,
    summary: input.summary,
    snapshot: input.snapshot,
    createdById: input.actor.id,
    createdByName: input.actor.name,
  })
  return revision
}

export async function listRevisions(entityType: RevisionEntity, entityId: string, limit = 25): Promise<RevisionSummary[]> {
  const rows = await getDb()
    .select({
      id: contentRevisions.id,
      revision: contentRevisions.revision,
      kind: contentRevisions.kind,
      summary: contentRevisions.summary,
      createdAt: contentRevisions.createdAt,
      createdByName: contentRevisions.createdByName,
    })
    .from(contentRevisions)
    .where(and(eq(contentRevisions.entityType, entityType), eq(contentRevisions.entityId, entityId)))
    .orderBy(desc(contentRevisions.revision))
    .limit(limit)
  return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }))
}

export async function getRevision(id: string) {
  const [row] = await getDb().select().from(contentRevisions).where(eq(contentRevisions.id, id))
  return row ?? null
}
