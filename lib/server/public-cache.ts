import "server-only"
import { revalidateTag } from "next/cache"
import { invalidateCacheTags } from "./cache"

/** Next.js cache tag for a content tag (shared with the `use cache` readers). */
export const nextTag = (tag: string) => `cms:${tag}`

/**
 * Invalidates published public content in both cache layers after a commit:
 * Redis entries are deleted, then the Next.js data cache is expired with
 * `expire: 0`, so the very next public request blocks on fresh data rather than
 * being served the previous version.
 */
export async function invalidatePublicContent(tags: string[]): Promise<void> {
  await invalidateCacheTags(tags)
  for (const tag of tags) {
    try {
      revalidateTag(nextTag(tag), { expire: 0 })
    } catch {
      // Outside a Next.js request (CLI seed, tests) there is no framework cache to expire.
    }
  }
}
