import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
const source = fs.readFileSync(path.join(root, "data/catalogue/products-data.ts"), "utf8")
const products = JSON.parse(source.slice(source.indexOf("= [") + 2, source.lastIndexOf("]") + 1))
const directions = JSON.parse(fs.readFileSync(path.join(root, "scripts/product-images/art-direction.json"), "utf8"))
const directionBySlug = new Map(directions.map(([slug, filename, concept]) => [slug, { filename, concept }]))
const reviewedPath = path.join(root, "scripts/product-images/reviewed.json")
const reviewed = new Set(fs.existsSync(reviewedPath) ? JSON.parse(fs.readFileSync(reviewedPath, "utf8")) : [])
if (directionBySlug.size !== products.length || products.some(({ slug }) => !directionBySlug.has(slug))) {
  throw new Error("Art direction must cover every unique catalogue slug exactly once")
}

const rows = products.map((product) => {
  const direction = directionBySlug.get(product.slug)
  const filename = direction.filename ?? `${product.slug}.png`
  return {
    slug: product.slug,
    name: product.title,
    category: product.category,
    deployment: product.deployment,
    purposeFromRecord: product.shortDescription,
    concept: direction.concept,
    targetPath: `/images/generated/products/${filename}`,
    status: reviewed.has(filename) ? "generated_and_visually_reviewed" : fs.existsSync(path.join(root, "public/images/generated/products", filename)) ? "generated_awaiting_visual_review" : direction.concept ? "planned_not_generated" : "manual_review_required",
  }
})
const escaped = (text) => String(text).replaceAll("|", "\\|").replaceAll("\n", " ")
const lines = [
  "# Product Image Generation Plan",
  "",
  "Date: 2026-12-01. Scope: product illustrations only; preserve layouts, product copy, filters and interactions.",
  "",
  `Source: \`data/catalogue/products-data.ts\`; ${products.length} unique active catalogue records. Categories and descriptions below are copied from those records, including existing inconsistencies. No taxonomy correction is included in this task.`,
  "",
  "Provider: Gemini access was checked and is unavailable (no configured keys, ADC or authorized image-generation connector). The user explicitly authorized the available built-in image generator instead. Model version is not exposed by that tool and must not be invented.",
  "",
  "## Art direction and quality gate",
  "",
  "Each asset is an individual 1024×1024 minimum PNG: translucent/frosted optical glass, restrained blue-violet gradients, subtle cyan highlights, realistic reflections and soft studio lighting from upper left. Isometric three-quarter camera; centered subject occupying approximately 65–80% of the canvas with safe margins. Transparent alpha requested; record actual alpha after decoding. No text, logos, cards, interface, watermark or collage. One coherent material and lighting system; distinct product concepts. Save original PNGs and inspect every output before mapping it to runtime UI. Internal contact sheets are QA artifacts only.",
  "",
  "The purpose column quotes local source content, not a new product claim. Acronym families were checked against primary SAP/OpenText documentation (sources below). Artwork concepts are visual interpretations of those purposes; they do not assert unverified bundle features. Existing copy/category/version inconsistencies remain untouched. The Business Suit/ECC record describes CRM; its relationship-network concept follows that description. The IS-U/CTRM/S4SCD concept depicts only the verified utilities family; the full bundle needs owner review. SCM title/description versions also disagree; artwork represents the family, not a release.",
  "",
  "## Product-by-product plan",
  "",
  "| Product | Canonical slug | Actual category | Purpose from product record | Suggested visual concept | Target PNG | Status |",
  "|---|---|---|---|---|---|---|",
  ...rows.map((p) => `| ${[p.name, p.slug, p.category, p.purposeFromRecord, p.concept ?? "Manual review: source description insufficient to select accurate imagery.", p.targetPath, p.status].map(escaped).join(" | ")} |`),
  "",
  "## Audited image slots",
  "",
  "| Surface | Existing geometry | Integration target |",
  "|---|---|---|",
  "| Homepage featured solutions | 112×80px inner media in 96px header | components/home/featured-solutions.tsx |",
  "| Homepage product explorer | 80×56px media in 64px header | components/home/home-product-explorer.tsx |",
  "| Catalogue and category pages | 80×56px media in 72px header | components/catalogue/catalogue-explorer.tsx |",
  "| Product detail | Currently 80×56px component inside max-width 448px, 16:10 frame | components/product-detail/product-detail-view.tsx |",
  "| Related products | 80×56px media in 80px header | components/product-detail/product-related.tsx |",
  "| Search and favorites | 80×56px media in 72px header | components/search/search-view.tsx; components/account/account-favorites.tsx |",
  "",
  "Use a single canonical slug-to-reviewed-asset map. Keep unknown assets null rather than pointing to nonexistent files or an unrelated product. Use next/image with object-contain, reserved dimensions and accurate sizes; lazy loading for cards; no layout changes. Product detail artwork may fill the already-reserved media frame.",
  "",
  "## Reference availability",
  "",
  "Inspected on disk: brain/reference-assets/approved-homepage-reference.webp. Chat reference images are visible as supplied by the user. The following named files are absent and need to be copied into brain/reference-assets/: solutions-card-empty-slots.webp, catalogue-card-empty-slots.webp, product-illustration-style-reference.webp, catalogue-category-ui-reference.webp. Do not claim these local files were inspected. Category navigation is not an artwork reference.",
  "",
  "## Purpose verification sources",
  "",
  ...JSON.parse(fs.readFileSync(path.join(root, "scripts/product-images/purpose-sources.json"), "utf8")).map(({source, usedFor}) => `- [${usedFor}](${source})`),
  "",
  "## Verification",
  "",
  "After generation: validate PNG signatures, decode every image, record dimensions/alpha/bytes/hash, visually inspect individually and in internal QA sheets, map only accepted assets, verify all routes and viewport widths 360/390/430/768/1024/1440px, and run lint, typecheck and build. See PRODUCT_IMAGE_GENERATION_REPORT.md for actual results. Initial baseline typecheck detected duplicate imports before the client directive in components/site/site-header.tsx; this was corrected externally during the session, before product-media validation.",
  "",
]
fs.writeFileSync(path.join(root, "brain/06-execution/PRODUCT_IMAGE_GENERATION_PLAN.md"), lines.join("\n"))
fs.writeFileSync(path.join(root, "brain/06-execution/product-image-generation-status.json"), `${JSON.stringify(rows, null, 2)}\n`)
console.log(JSON.stringify({ products: rows.length, conceptsReady: rows.filter((p) => p.concept).length, manualReview: rows.filter((p) => !p.concept).length }))
