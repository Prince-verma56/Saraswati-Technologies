import type { SeoTargetType } from "@/lib/admin/validation/seo"
import { getStructuredData } from "@/lib/content/seo"

/**
 * Renders administrator-supplied JSON-LD. `<` is escaped so the payload can
 * never close the script element or inject markup.
 */
export async function StructuredData({ type, targetKey }: { type: SeoTargetType; targetKey: string }) {
  const data = await getStructuredData(type, targetKey)
  if (!data) return null
  const json = JSON.stringify(data).replace(/</g, "\\u003c")
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
}
