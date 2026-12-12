"use client"

import type { DownloadCategorySummary, SoftwarePackageData } from "@/lib/admin/validation/downloads"
import type { MediaSummary } from "@/lib/admin/validation/media"
import { PackageCard } from "@/components/downloads/package-card"

/**
 * The real public card, rendered from the form's current values.
 *
 * ## Why this imports the public component rather than imitating it
 *
 * A preview that is a second implementation of a card is a preview that will
 * eventually be wrong, and it will be wrong in exactly the way that matters:
 * showing an administrator something reassuring that visitors never see. So
 * this is the same component the public page renders, fed the draft.
 *
 * The only thing adapted is the icon: the editor holds a `MediaSummary` from
 * the picker, and the card wants the public site's `ResolvedImage`.
 */
export function PackagePreview({
  values,
  categories,
  icon,
}: {
  values: SoftwarePackageData
  categories: DownloadCategorySummary[]
  icon: MediaSummary | null
}) {
  const category = categories.find((entry) => entry.id === values.categoryId)

  return (
    <div className="mx-auto max-w-2xl">
      <PackageCard
        item={{
          slug: values.slug || "preview",
          name: values.name || "Untitled package",
          summary: values.summary,
          platform: values.platform,
          version: values.version,
          fileFormat: values.fileFormat,
          fileName: values.fileName,
          fileSizeBytes: values.fileSizeBytes,
          releaseDate: values.releaseDate,
          fileUpdatedAt: values.fileUpdatedAt,
          systemRequirements: values.systemRequirements,
          categoryKey: category?.key ?? "",
          categoryLabel: category?.label ?? "",
          isLatest: true,
          restricted: values.visibility !== "public",
          iconImageId: icon ? icon.id : null,
          // Preview only: the buttons are inert, so no address is needed and
          // none is rendered into the admin page.
          viewUrl: "",
          downloadUrl: "",
          guideHref: null,
        }}
        icon={
          icon
            ? { src: icon.url, alt: icon.altText, width: icon.width, height: icon.height, unoptimized: icon.mimeType === "image/svg+xml" }
            : undefined
        }
        entitled={true}
        onDownload={() => {
          /* Inert in the preview: this is what the card looks like, not a way to use it. */
        }}
      />
      <p className="mt-4 text-center text-[12px] leading-relaxed text-muted-foreground">
        Preview only — the buttons do nothing here. Visitors see the download confirmation with the filename, size and a note that Google
        Drive serves the file.
      </p>
    </div>
  )
}