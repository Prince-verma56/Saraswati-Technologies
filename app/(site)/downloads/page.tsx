import type { Metadata } from "next"
import { headers } from "next/headers"
import { Suspense } from "react"
import { FolderOpen, LifeBuoy } from "lucide-react"
import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { DownloadCentre } from "@/components/downloads/download-centre"
import { GuideBand, type GuideBandItem } from "@/components/downloads/guide-band"
import { DownloadsHero } from "@/components/downloads/downloads-hero"
import type { GuideCardItem } from "@/components/downloads/guide-card"
import type { PackageCardItem } from "@/components/downloads/package-card"
import { detectPlatform, formatFileSize, formatResourceDate, type DownloadPlatform } from "@/lib/downloads/format"
import { getDownloadCatalogue, occupiedCategories, occupiedPlatforms, type DownloadCatalogue } from "@/lib/content/downloads"
import { buildMetadata } from "@/lib/content/seo"

/**
 * The public software download centre.
 *
 * ## What is static and what is not
 *
 * Everything on this page comes from the cached catalogue, so the shell and
 * the whole catalogue prerender. The one request-time fact — which operating
 * system the visitor is on — is read inside a `Suspense` boundary, so it
 * personalises the *ordering* of the cards without making the route dynamic
 * or delaying the first paint.
 *
 * Entitlement is deliberately not read here; see `lib/content/downloads`.
 */

export async function generateMetadata(): Promise<Metadata> {
  return buildMetadata("page", "downloads", {
    title: "Software & Downloads",
    description:
      "Official Saraswati Technologies software packages, platform-specific installers and step-by-step setup documentation for Windows and macOS.",
    path: "/downloads",
  })
}

export default async function DownloadsPage() {
  const catalogue = await getDownloadCatalogue()
  const platforms = occupiedPlatforms(catalogue) as DownloadPlatform[]

  return (
    <div className="w-full">
      <DownloadsHero platforms={platforms} hasGuides={catalogue.documents.length > 0} packageCount={catalogue.packages.length} />

      <div className="section-y">
        <Container>
          <Suspense fallback={<Catalogue catalogue={catalogue} suggestedPlatform={null} />}>
            <PersonalisedCatalogue catalogue={catalogue} />
          </Suspense>

          <HelpPanel folderUrl={folderFallback(catalogue)} />
        </Container>
      </div>
    </div>
  )
}

/**
 * The visitor's own platform, read from the request.
 *
 * Only ever used to put their build first. The fallback above renders the
 * identical catalogue in published order, so the page is complete and usable
 * before this resolves and nothing shifts except the order of two cards.
 */
async function PersonalisedCatalogue({ catalogue }: { catalogue: DownloadCatalogue }) {
  const userAgent = (await headers()).get("user-agent") ?? ""
  return <Catalogue catalogue={catalogue} suggestedPlatform={detectPlatform(userAgent)} />
}

function Catalogue({ catalogue, suggestedPlatform }: { catalogue: DownloadCatalogue; suggestedPlatform: DownloadPlatform | null }) {
  const guidesByPackage = new Map<string, string>()
  for (const document of catalogue.documents) {
    for (const packageId of document.packageIds) {
      if (!guidesByPackage.has(packageId)) guidesByPackage.set(packageId, `#guide-${document.slug}`)
    }
  }
  // With exactly one guide published, every package can point at it: there is
  // no ambiguity about which document somebody means.
  const onlyGuide = catalogue.documents.length === 1 ? `#guide-${catalogue.documents[0]!.slug}` : null

  const packages: PackageCardItem[] = catalogue.packages.map((item) => ({
    slug: item.slug,
    name: item.name,
    summary: item.summary,
    platform: item.platform,
    version: item.version,
    fileFormat: item.fileFormat,
    fileName: item.fileName,
    fileSizeBytes: item.fileSizeBytes,
    releaseDate: item.releaseDate,
    fileUpdatedAt: item.fileUpdatedAt,
    systemRequirements: item.systemRequirements,
    categoryKey: item.categoryKey,
    categoryLabel: item.categoryLabel,
    isLatest: item.isLatest,
    restricted: item.visibility !== "public",
    iconImageId: item.iconImageId,
    viewUrl: item.viewUrl,
    downloadUrl: item.downloadUrl,
    guideHref: guidesByPackage.get(item.id) ?? onlyGuide,
  }))

  const guides: GuideCardItem[] = catalogue.documents.map((item) => ({
    slug: item.slug,
    title: item.title,
    description: item.description,
    categoryKey: item.categoryKey,
    categoryLabel: item.categoryLabel,
    platforms: item.platforms,
    source: item.source,
    fileName: item.fileName,
    fileSizeBytes: item.fileSizeBytes,
    pageCount: item.pageCount,
    documentUpdatedAt: item.documentUpdatedAt,
    restricted: item.visibility !== "public",
    filePath: item.filePath,
    previewUrl: item.previewUrl,
    viewUrl: item.viewUrl,
  }))

  const band = setupGuide(catalogue)

  return (
    <DownloadCentre
      packages={packages}
      guides={guides}
      guideBand={band ? <GuideBand guide={band} /> : null}
      icons={catalogue.images}
      categories={occupiedCategories(catalogue).map((category) => ({ key: category.key, label: category.label }))}
      folderUrl={folderFallback(catalogue)}
      suggestedPlatform={suggestedPlatform}
    />
  )
}

/**
 * The guide the band offers, if one is published.
 *
 * The documents list is already in published order, so the first entry is the
 * owner's own answer to "which guide does somebody need first". Nothing here
 * invents a fact: a missing page count or size simply does not appear.
 */
function setupGuide(catalogue: DownloadCatalogue): GuideBandItem | null {
  const guide = catalogue.documents[0]
  if (!guide) return null

  return {
    title: guide.title,
    description: guide.description,
    meta: [
      "PDF",
      guide.pageCount ? `${guide.pageCount} page${guide.pageCount === 1 ? "" : "s"}` : "",
      formatFileSize(guide.fileSizeBytes),
      guide.documentUpdatedAt ? `Updated ${formatResourceDate(guide.documentUpdatedAt)}` : "",
    ]
      .filter(Boolean)
      .join(" · "),
    fileName: guide.fileName,
    // One guide: straight to its card. Several: the section, so the reader chooses.
    anchor: catalogue.documents.length === 1 ? `#guide-${guide.slug}` : "#guides",
    /**
     * A restricted guide's address is deliberately stripped from the cached
     * catalogue, so there is nothing to hand out here. The band then offers
     * only Preview, and the card below asks the visitor to sign in.
     */
    downloadHref: guide.visibility === "public" ? (guide.source === "drive" ? guide.viewUrl : guide.filePath) : "",
    isUpload: guide.source === "upload",
  }
}

/**
 * The shared folder every package falls back to.
 *
 * Taken from whichever published package names one, rather than written into
 * the source: if the owner moves the folder, they change it in the panel and
 * the fallback follows.
 */
function folderFallback(catalogue: DownloadCatalogue): string {
  const withFolder = catalogue.packages.find((item) => item.folderUrl)
  return withFolder?.folderUrl ?? ""
}

function HelpPanel({ folderUrl }: { folderUrl: string }) {
  return (
    <section className="mt-14 overflow-hidden rounded-[2rem] border border-[#1b2d6b] bg-[linear-gradient(145deg,#0d1d52_0%,#122566_58%,#1a2c74_100%)] p-7 text-white shadow-[0_28px_60px_-34px_rgba(13,29,82,0.7)] sm:p-9">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-xl">
          <p className="text-eyebrow text-[#8fb6ff]">Need a hand?</p>
          <h2 className="mt-3 text-[1.375rem] font-bold leading-snug tracking-[-0.025em] sm:text-[1.5rem]">
            Our engineers set these systems up every day.
          </h2>
          <p className="mt-3 text-[14px] leading-relaxed text-white/75">
            If a package will not download, a file has been moved, or you would like someone to walk the installation through with you, our
            support team is available 24×7.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="lg" variant="secondary" render={<Link href="/contact" />}>
            <LifeBuoy aria-hidden="true" /> Contact support
          </Button>
          {folderUrl && (
            <Button
              size="lg"
              variant="outline"
              className="border-white/30 bg-white/5 text-white hover:border-white hover:bg-white hover:text-ink"
              render={<a href={folderUrl} target="_blank" rel="noopener noreferrer" />}
            >
              <FolderOpen aria-hidden="true" /> Open the shared folder
            </Button>
          )}
        </div>
      </div>
      {folderUrl && (
        <p className="mt-6 border-t border-white/12 pt-5 text-[12.5px] leading-relaxed text-white/60">
          Packages are delivered by Google Drive. If an individual file link stops working, the shared folder above holds every current
          build — or tell us and we will republish it.
        </p>
      )}
    </section>
  )
}
