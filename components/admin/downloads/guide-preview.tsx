"use client"

import type { DownloadCategorySummary, InstallationDocumentData } from "@/lib/admin/validation/downloads"
import { GuideCard } from "@/components/downloads/guide-card"
import { driveFilePreviewUrl, driveFileViewUrl } from "@/lib/downloads/drive"

/**
 * The real public guide card, rendered from the draft.
 *
 * Same reasoning as the package preview: it imports the component visitors
 * see rather than imitating it, so a preview can never be reassuring about a
 * card that does not exist.
 */
export function GuidePreview({
  values,
  categories,
  file,
}: {
  values: InstallationDocumentData
  categories: DownloadCategorySummary[]
  file: { fileName: string; sizeBytes: number; pageCount: number | null; version: number; path: string } | null
}) {
  const category = categories.find((entry) => entry.id === values.categoryId)
  const isDrive = values.source === "drive"

  return (
    <div className="mx-auto max-w-md">
      <GuideCard
        item={{
          slug: values.slug || "preview",
          title: values.title || "Untitled guide",
          description: values.description,
          categoryKey: category?.key ?? "",
          categoryLabel: category?.label ?? "",
          platforms: values.platforms,
          source: values.source,
          fileName: isDrive ? "" : file?.fileName ?? "",
          fileSizeBytes: isDrive ? 0 : file?.sizeBytes ?? 0,
          pageCount: values.pageCount ?? file?.pageCount ?? null,
          documentUpdatedAt: values.documentUpdatedAt,
          restricted: values.visibility !== "public",
          filePath: isDrive ? "" : file?.path ?? "",
          previewUrl: isDrive && values.driveFileId ? driveFilePreviewUrl(values.driveFileId) : "",
          viewUrl: isDrive && values.driveFileId ? driveFileViewUrl(values.driveFileId) : "",
        }}
        // The preview shows the card at its most capable, so an administrator
        // sees the published state rather than the signed-out one.
        entitled={true}
      />
      <p className="mt-4 text-center text-[12px] leading-relaxed text-muted-foreground">
        Preview only. A visitor without an account sees the restricted version of this card when the guide is not public.
      </p>
    </div>
  )
}
