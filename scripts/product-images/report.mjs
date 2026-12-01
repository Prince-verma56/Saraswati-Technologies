import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
const read = (relative) => JSON.parse(fs.readFileSync(path.join(root, relative), "utf8"))
const optional = (relative, fallback) => fs.existsSync(path.join(root, relative)) ? read(relative) : fallback
const status = read("brain/06-execution/product-image-generation-status.json")
const quality = read("brain/06-execution/product-image-qa/quality.json")
const reviewed = new Set(read("scripts/product-images/reviewed.json"))
const browser = optional("brain/06-execution/product-image-qa/browser/results.json", null)
const checks = optional("brain/06-execution/product-image-qa/checks.json", null)
const totalBytes = quality.reduce((sum, image) => sum + image.bytes, 0)
const missing = status.filter((item) => !reviewed.has(path.basename(item.targetPath)))
const lines = [
  "# Product Image Generation Report", "",
  "Date: 2026-12-01. Scope: original product artwork and its integration only.", "",
  `Status: ${missing.length ? "IN PROGRESS" : "Generated and integrated; see verification results below"}. ${status.length} catalogue assets planned; ${quality.length} PNGs generated; ${reviewed.size} visually reviewed; ${missing.length} remaining.`, "",
  "## Provider and access", "",
  "Gemini was unavailable: GEMINI_API_KEY, GOOGLE_API_KEY, GOOGLE_APPLICATION_CREDENTIALS, GOOGLE_CLOUD_PROJECT, GOOGLE_CLOUD_LOCATION and GOOGLE_GENAI_USE_VERTEXAI were absent in process, user and machine environments. No .env files, default Google Cloud ADC file, repository Gemini workflow, or authorized Gemini image connector was found. Installed Google Workspace connectors do not provide image generation. No keys or secret values were printed or written.", "",
  "The user explicitly selected the available built-in image generator instead. Actual tool: image_gen. The underlying model/version is not exposed by this tool; none is claimed. Actual PNG bytes were generated and copied from the tool's local output into public/images/generated/products/. No text-only results, web downloads, screenshot crops or synthetic logos were substituted.", "",
  "Official [Google image-generation documentation](https://aistudio.google.com/docs/image-generation) was checked for image-capable models and supported SDK output. No Gemini API call was made. Built-in generation required no project API key or added runtime dependency.", "",
  "## Asset quality and storage", "",
  `Original PNGs: ${quality.length}; total ${(totalBytes / 1024 / 1024).toFixed(2)} MiB. All files are decoded with sharp, checked for the PNG binary signature and minimum 1024×1024 dimensions, and recorded with dimensions, colour space, alpha coverage, object bounds, file size and SHA-256 in product-image-qa/quality.json. Actual transparent backgrounds: ${quality.filter((item) => item.transparentPixelRatio > 0).length}.`, "",
  "Visual review covers subject/concept, sharpness, framing, consistency, edges, clipping, visible text, visible watermark and fake logos. Internal QA contact sheets live under brain/06-execution/product-image-qa/ and are never served as artwork. Reviewed files are listed in scripts/product-images/reviewed.json. The reusable style prompt and product concepts are in scripts/product-images/common-prompt.txt and art-direction.json; exact submitted prompts and tool output paths are recorded in generation-provenance.json.", "",
  "Rejected attempts: initial Learning Hub artwork included interface-like tiles; initial CAR artwork included device screens with pictograms. Both were excluded from runtime, preserved under product-image-qa/rejected/, and regenerated as physical glass sculptures (book/bookmarks and converging data channels). Counts above refer to selected product PNGs, not rejected attempts.", "",
  "Original PNGs are preserved. Runtime uses Next.js Image optimization and its responsive srcset; no destructive resizing, background removal or lossy replacement of originals was performed. Cards request 80px or 112px display widths, while product detail uses a responsive sizes hint within its existing frame. No new animation was introduced. Transparent art is delivered without the former placeholder rectangle/border.", "",
  "## Product mapping and routes", "",
  "One canonical map: data/catalogue/product-images.ts. ProductImage resolves canonical slugs, contains artwork without distortion and reserves existing geometry. Unknown slugs or image-load failures retain a neutral fallback. Featured solution data supplies the actual catalogue slug, avoiding title-based guessing. Existing product copy, data categories, search/filter/sort logic, layout and interactions are preserved.", "",
  "Integrated surfaces: homepage featured solutions and product explorer; /products; all seven /products/category/[slug] routes; all 53 /products/[slug] routes; related products; /search; /account/favorites. The card wrapper retains 80×56px and featured wrapper 112×80px. Product detail uses its existing 16:10 frame instead of the previous tiny 80×56px image. Branding and category icons remain separate HTML/UI assets.", "",
  "## Source ambiguities", "",
  "All illustration concepts use local descriptions or verified SAP/OpenText product-family purposes; primary-source URLs are recorded in purpose-sources.json and the generation plan. The artwork is conceptual, not a product screenshot or claim about bundled entitlements. Existing data issues remain for owner review: Business Suit/ECC title versus CRM description; SCM 7.4 title versus 7.5 description; utilities bundle CTRM/S4SCD specifics; and product-family taxonomy/deployment differences in the source fixture. Concepts depict the supported family or explicit description rather than inventing missing bundle features.", "",
  "## References", "",
  "Inspected local approved-homepage-reference.webp and the user-supplied chat images. Four named files are absent and still need copying into brain/reference-assets/: solutions-card-empty-slots.webp, catalogue-card-empty-slots.webp, product-illustration-style-reference.webp and catalogue-category-ui-reference.webp. No unavailable local screenshot is reported as inspected.", "",
  "## Verification", "",
  browser ? `Browser QA: ${browser.checks} route/viewport inspections, ${browser.failures} media failures, ${browser.errors.length} console/page errors, ${browser.warnings.length} console warnings, ${browser.failedRequests.length} failed image requests. Widths: ${browser.viewports.join(", ")}px. Full detail-route coverage plus all category routes; responsive homepage/catalogue/deployment categories/detail/search checks. Raw observations and screenshots: product-image-qa/browser/.` : "Browser QA: pending.", "",
  browser ? `Pages with measured horizontal overflow: ${browser.results.filter((result) => result.horizontalOverflow).length}. Every media frame records loaded image URL, canonical mapping, containment, dimensions and viewport bounds. The existing header action row extends approximately 11px beyond the viewport at 390px (confirmed before full media integration); this is outside product media and was not redesigned. The maximum observed shift attributed to product media is ${Math.max(...browser.results.map((result) => result.productImageLayoutShift ?? 0))}.` : "Responsive verification: pending. Preview identified existing header action-row overflow (~11px at 390px); the product media fits its frame.", "",
  checks ? Object.entries(checks).map(([command, result]) => `- ${command}: ${result}`).join("\n") : "Lint, typecheck and build: pending final validation.", "",
  "Initial baseline detected a header lint warning and duplicate-import/typecheck errors before product-media edits. That header was corrected externally during this session; this task did not rewrite it. No packages were added to the application or package-lock.json. Optional Playwright QA was installed in an OS temporary directory, using the installed Edge browser. The existing development server was reused without stopping it.", "",
  "## Generated filenames, mappings and file details", "",
  "| Canonical slug | Image path | Format/dimensions | Alpha | Review |", "|---|---|---|---|---|",
  ...status.map((item) => {
    const filename = path.basename(item.targetPath)
    const image = quality.find((entry) => entry.filename === filename)
    return `| ${item.slug} | ${item.targetPath} | ${image ? `PNG ${image.width}×${image.height}` : "Not generated"} | ${image ? image.transparentPixelRatio > 0 ? "Actual transparency" : "Opaque" : "N/A"} | ${reviewed.has(filename) ? "Accepted" : "Pending"} |`
  }), "",
  "## Remaining work", "",
  missing.length ? missing.map((item) => `- ${item.name}: ${item.status}`).join("\n") : "No missing product assets. Missing reference copies and existing source-content ambiguities are documented above. No subsequent development phase or backend work was started.", "",
]
fs.writeFileSync(path.join(root, "brain/06-execution/PRODUCT_IMAGE_GENERATION_REPORT.md"), lines.join("\n"))
console.log(JSON.stringify({ generated: quality.length, reviewed: reviewed.size, missing: missing.length }))
