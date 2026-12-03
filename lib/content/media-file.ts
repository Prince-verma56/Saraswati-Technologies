import "server-only"
import { eq } from "drizzle-orm"
import { UUID_PATTERN } from "@/lib/cms/fields"
import { mediaUrl } from "@/lib/admin/validation/media"
import { getDb } from "@/lib/server/db/client"
import { mediaAssets } from "@/lib/server/db/schema"
import { hasDatabase } from "@/lib/server/env"
import { getStorage } from "@/lib/server/storage"

export type MediaFileResult =
  | { kind: "file"; body: Buffer; mimeType: string }
  | { kind: "moved"; location: string }
  | { kind: "missing" }

/**
 * Resolves `/media/<id>/<version>/<name>` to the stored bytes of an uploaded
 * asset. Static assets live in /public and are never served from here. An older
 * version number redirects to the current URL, so replaced files never linger.
 */
export async function readMediaFile(id: string, version: string): Promise<MediaFileResult> {
  if (!hasDatabase() || !UUID_PATTERN.test(id)) return { kind: "missing" }
  const [asset] = await getDb().select().from(mediaAssets).where(eq(mediaAssets.id, id))
  if (!asset || asset.provider === "static") return { kind: "missing" }
  if (String(asset.version) !== version) return { kind: "moved", location: mediaUrl(asset) }
  const body = await getStorage().get(asset.storageKey)
  if (!body) return { kind: "missing" }
  return { kind: "file", body, mimeType: asset.mimeType }
}
