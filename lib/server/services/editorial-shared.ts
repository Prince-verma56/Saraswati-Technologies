import "server-only"
import { and, inArray, type SQL } from "drizzle-orm"
import { UUID_PATTERN } from "@/lib/cms/fields"
import type { Executor } from "../db/client"
import { mediaAssets } from "../db/schema"
import { ActionError, isUniqueViolation } from "../errors"

export const PAGE_SIZES = [10, 20, 50] as const

export interface ListParams {
  q?: string
  status?: string
  sort?: string
  page: number
  pageSize: number
}

/** Escapes LIKE wildcards in user search input. */
export function likeTerm(q: string): string {
  return `%${q.replace(/[%_\\]/g, "\\$&")}%`
}

export function whereAll(conditions: (SQL | undefined)[]): SQL | undefined {
  const present = conditions.filter((condition): condition is SQL => Boolean(condition))
  return present.length ? and(...present) : undefined
}

/**
 * Publishing requires every referenced library image to carry alt text, so no
 * published page ships an inaccessible image. Static defaults have verified alt text.
 */
export async function assertImagesHaveAltText(tx: Executor, values: (string | null | undefined)[]): Promise<Record<string, string[]>> {
  const ids = values.filter((value): value is string => Boolean(value && UUID_PATTERN.test(value)))
  if (ids.length === 0) return {}
  const rows = await tx.select({ id: mediaAssets.id, altText: mediaAssets.altText, name: mediaAssets.displayName }).from(mediaAssets).where(inArray(mediaAssets.id, ids))
  const missing = rows.filter((row) => row.altText.trim() === "").map((row) => row.name)
  const absent = ids.filter((id) => !rows.some((row) => row.id === id))
  const errors: Record<string, string[]> = {}
  if (absent.length) errors._images = ["A selected image no longer exists in the media library."]
  if (missing.length) errors._alt = [`Add alt text in the Media Library before publishing: ${missing.join(", ")}.`]
  return errors
}

export function rethrowSlugConflict(error: unknown, label: string): never {
  if (isUniqueViolation(error)) {
    throw new ActionError("conflict", `Another ${label} already uses this slug.`, { slug: ["This slug is already in use."] })
  }
  throw error
}

export function throwIfErrors(errors: Record<string, string[]>, message: string): void {
  if (Object.keys(errors).length > 0) throw new ActionError("invalid", message, errors)
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}
