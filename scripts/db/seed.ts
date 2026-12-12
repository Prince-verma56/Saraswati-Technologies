/**
 * Idempotent seed (`npm run db:seed`). Safe to run repeatedly and against an
 * existing database: it only inserts what is missing and never overwrites
 * content an administrator has edited.
 *
 * It creates only verified data already shipped in the codebase:
 *   - the permission catalogue and the Super Admin / Editor roles
 *   - existing /public images as read-only media-library entries
 *   - CMS page rows from the page definitions (their verified defaults)
 *   - company/system settings from content/footer.ts
 *   - the seven verified services from content/services.ts (only if the
 *     services table is completely empty)
 *   - the verified product prices read from the company's own published store
 *   - the two software packages supplied by the owner, with file name, format
 *     and byte size verified against Google Drive
 * No administrators, enquiries, case studies or job listings are invented.
 */
import { readFile } from "node:fs/promises"
import path from "node:path"
import sharp from "sharp"
import { count, eq } from "drizzle-orm"
import { loadLocalEnv } from "../lib/load-env"

loadLocalEnv()

async function main() {
  const { getDb, closeDb } = await import("@/lib/server/db/client")
  const { closeRedis } = await import("@/lib/server/redis")
  const schema = await import("@/lib/server/db/schema")
  const { STATIC_ASSETS } = await import("@/lib/cms/static-assets")
  const { SERVICES } = await import("@/content/services")
  const { ensureAccessControlCatalog } = await import("@/lib/server/services/access-catalog")
  const { ensurePageRows, rebuildPageMediaUsages, recordInitialPageRevisions } = await import("@/lib/server/services/page-service")
  const { ensureSettingsRows } = await import("@/lib/server/services/settings-service")
  const { ensureProductPricingRows } = await import("@/lib/server/services/product-pricing-service")
  const { ensureProductRows } = await import("@/lib/server/services/product-service")
  const { ensureDownloadPackageRows } = await import("@/lib/server/services/software-package-service")
  const { syncMediaUsages } = await import("@/lib/server/services/media-service")
  const { createRevision } = await import("@/lib/server/services/revisions")
  const { recordAudit } = await import("@/lib/server/audit")

  const url = new URL(process.env.DATABASE_URL ?? "")
  console.log(`Seeding ${url.hostname}:${url.port}${url.pathname} …`)
  const db = getDb()
  const system = { id: "00000000-0000-0000-0000-000000000000", name: "System seed" }
  const cli = { ip: null, userAgent: "cli:db:seed" }

  const summary = await db.transaction(async (tx) => {
    await ensureAccessControlCatalog(tx)

    let registered = 0
    for (const asset of STATIC_ASSETS) {
      const file = path.join(process.cwd(), "public", asset.path)
      let buffer: Buffer
      try {
        buffer = await readFile(file)
      } catch {
        console.warn(`  skipped missing asset ${asset.path}`)
        continue
      }
      const meta = await sharp(buffer).metadata()
      const mime = meta.format === "png" ? "image/png" : meta.format === "jpeg" ? "image/jpeg" : meta.format === "webp" ? "image/webp" : "image/svg+xml"
      const inserted = await tx
        .insert(schema.mediaAssets)
        .values({
          provider: "static",
          storageKey: asset.path,
          fileName: path.basename(asset.path),
          displayName: asset.displayName,
          altText: asset.altText,
          mimeType: mime,
          sizeBytes: buffer.length,
          width: meta.width ?? null,
          height: meta.height ?? null,
          category: asset.category,
        })
        .onConflictDoNothing({ target: schema.mediaAssets.storageKey })
        .returning({ id: schema.mediaAssets.id })
      registered += inserted.length
    }
    const staticRows = await tx.select({ id: schema.mediaAssets.id, storageKey: schema.mediaAssets.storageKey }).from(schema.mediaAssets).where(eq(schema.mediaAssets.provider, "static"))
    const idByPath = new Map(staticRows.map((row) => [row.storageKey, row.id]))
    const mapImage = (value: string) => (value.startsWith("/") ? idByPath.get(value) ?? value : value)

    const pagesCreated = await ensurePageRows(tx, mapImage)
    await rebuildPageMediaUsages(tx)
    await recordInitialPageRevisions(tx, system)
    await ensureSettingsRows(tx, mapImage)

    let servicesCreated = 0
    const [{ value: existingServices }] = await tx.select({ value: count() }).from(schema.services)
    if (existingServices === 0) {
      for (const [position, chapter] of SERVICES.entries()) {
        const data = {
          title: chapter.title,
          slug: chapter.id,
          category: chapter.label,
          shortDescription: chapter.summary,
          fullDescription: "",
          coverImageId: idByPath.get(chapter.visual) ?? null,
          gallery: [],
          keyFeatures: chapter.deliverables,
          technicalScope: (chapter.steps ?? []).map((step) => ({ title: step.title, description: step.text })),
          layout: chapter.layout,
          // No fixed service fee is published, so every service starts on quote.
          pricing: {
            pricingMode: "quote" as const,
            priceAmount: null,
            currency: "INR" as const,
            priceLabel: "",
            billingPeriod: "",
            taxDisplayText: "",
            pricingDescription: "",
            showPrice: false,
          },
        }
        const snapshot = { ...data, redirectFrom: [] as string[] }
        const [row] = await tx
          .insert(schema.services)
          .values({
            ...data,
            pricingMode: data.pricing.pricingMode,
            priceAmount: data.pricing.priceAmount,
            currency: data.pricing.currency,
            priceLabel: data.pricing.priceLabel,
            billingPeriod: data.pricing.billingPeriod,
            taxDisplayText: data.pricing.taxDisplayText,
            pricingDescription: data.pricing.pricingDescription,
            showPrice: data.pricing.showPrice,
            position,
            status: "published",
            publishedSlug: data.slug,
            publishedData: snapshot,
            publishedAt: new Date(),
          })
          .returning({ id: schema.services.id })
        await createRevision(tx, { entityType: "service", entityId: row.id, kind: "publish", summary: "Imported from the verified /services content", snapshot, actor: system })
        if (data.coverImageId) await syncMediaUsages(tx, "service", row.id, [{ value: data.coverImageId, field: "cover", label: `Service › ${data.title}` }])
        servicesCreated++
      }
    }

    // The verified catalogue, promoted into rows so it can be administered.
    // Each product keeps `sourceAppearance` as its provenance.
    const productsCreated = await ensureProductRows(tx)

    // Verified commercial figures from the company's own published store.
    const pricingCreated = await ensureProductPricingRows(tx)

    /**
     * The two software packages the owner supplied, with name, format and
     * byte size read from Google Drive itself. No version, release date or
     * system requirement is seeded, because the business has not stated any
     * and a placeholder would be read as a fact.
     */
    const packagesCreated = await ensureDownloadPackageRows(tx, system.id)

    await recordAudit(tx, {
      actor: null,
      action: "system.seeded",
      entityType: "system",
      summary: `Seed applied: ${registered} media, ${pagesCreated} pages, ${servicesCreated} services, ${productsCreated} products, ${pricingCreated} product prices, ${packagesCreated} software packages added`,
      request: cli,
    })
    return { registered, pagesCreated, servicesCreated, productsCreated, pricingCreated, packagesCreated }
  })

  console.log(
    `Done. Media registered: ${summary.registered}, pages created: ${summary.pagesCreated}, services imported: ${summary.servicesCreated}, products created: ${summary.productsCreated}, product prices written: ${summary.pricingCreated}, software packages published: ${summary.packagesCreated}.`
  )
  await closeRedis()
  await closeDb()
}

main().catch((error) => {
  console.error("Seed failed:", error)
  process.exit(1)
})
