import fs from "node:fs"
import path from "node:path"
import os from "node:os"
import { createRequire } from "node:module"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
// Keep this optional QA dependency outside the application/npm lockfile.
const require = createRequire(path.join(process.env.PRODUCT_IMAGE_PLAYWRIGHT_PATH ?? path.join(os.tmpdir(), "saraswati-product-image-qa"), "package.json"))
const { chromium } = require("playwright")
const baseUrl = process.env.PRODUCT_IMAGE_QA_URL ?? "http://localhost:3000"
const output = path.join(root, "brain/06-execution/product-image-qa/browser")
fs.mkdirSync(output, { recursive: true })
const source = fs.readFileSync(path.join(root, "data/catalogue/products-data.ts"), "utf8")
const products = JSON.parse(source.slice(source.indexOf("= [") + 2, source.lastIndexOf("]") + 1))
const directions = JSON.parse(fs.readFileSync(path.join(root, "scripts/product-images/art-direction.json"), "utf8"))
const mapping = Object.fromEntries(directions.map(([slug, filename]) => [slug, `/images/generated/products/${filename ?? `${slug}.png`}`]))
const executablePath = process.env.PRODUCT_IMAGE_BROWSER_PATH ?? "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
const browser = await chromium.launch({ executablePath, headless: true })
const context = await browser.newContext({ reducedMotion: "reduce", deviceScaleFactor: 1 })
await context.addInitScript((slugs) => {
  localStorage.setItem("saraswati_favorites_v1", JSON.stringify(slugs))
  window.__productImageShifts = []
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (!entry.hadRecentInput && entry.sources?.some((source) => source.node?.closest?.("[data-product-slug]"))) {
        window.__productImageShifts.push(entry.value)
      }
    }
  }).observe({ type: "layout-shift", buffered: true })
}, products.slice(0, 3).map((product) => product.slug))
const page = await context.newPage()
const errors = []
const warnings = []
const failedRequests = []
const imageResponses = new Map()
page.on("response", (response) => {
  const url = new URL(response.url())
  if (url.pathname === "/_next/image" && url.searchParams.get("url")?.startsWith("/images/generated/products/")) {
    const headers = response.headers()
    imageResponses.set(response.url(), { source: url.searchParams.get("url"), requestedWidth: Number(url.searchParams.get("w")), status: response.status(), contentType: headers["content-type"], contentLength: headers["content-length"] ? Number(headers["content-length"]) : null })
  }
})
page.on("pageerror", (error) => errors.push({ route: page.url(), message: error.message }))
page.on("console", (message) => {
  if (message.type() === "error") errors.push({ route: page.url(), message: message.text() })
  if (message.type() === "warning") warnings.push({ route: page.url(), message: message.text() })
})
page.on("requestfailed", (request) => {
  if (request.url().includes("/images/generated/products") || request.url().includes("/_next/image")) {
    failedRequests.push({ url: request.url(), failure: request.failure() })
  }
})
const results = []
async function inspect(route, width, screenshot = false) {
  await page.setViewportSize({ width, height: 1000 })
  const response = await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle", timeout: 90000 })
  await page.locator("[data-product-slug]").first().waitFor({ timeout: 30000 })
  const slots = page.locator("[data-product-slug]")
  const slotCount = await slots.count()
  // Trigger native lazy loading at every media slot, including related products.
  for (let index = 0; index < slotCount; index++) {
    const slot = slots.nth(index)
    await slot.scrollIntoViewIfNeeded()
    await slot.locator("img").evaluate((image) => image.decode()).catch(() => {})
  }
  const data = await page.evaluate((expected) => {
    const frames = [...document.querySelectorAll("[data-product-slug]")].map((element) => {
      const image = element.querySelector("img")
      const rect = element.getBoundingClientRect()
      const slug = element.getAttribute("data-product-slug")
      const current = image ? new URL(image.currentSrc || image.src, location.href) : null
      const src = current?.searchParams.get("url") ?? current?.pathname ?? null
      return {
        slug, src, expected: expected[slug],
        loaded: Boolean(image?.complete && image.naturalWidth > 0),
        fit: image ? getComputedStyle(image).objectFit : null,
        width: Math.round(rect.width), height: Math.round(rect.height),
        outsideViewport: rect.left < -1 || rect.right > innerWidth + 1,
      }
    })
    return { frames, horizontalOverflow: document.documentElement.scrollWidth > innerWidth + 1, productImageLayoutShift: window.__productImageShifts.reduce((sum, value) => sum + value, 0) }
  }, mapping)
  const result = { route, width, status: response?.status(), ...data }
  results.push(result)
  if (screenshot) {
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({ path: path.join(output, `${route.replaceAll(/[^a-z0-9]+/gi, "-") || "home"}-${width}.png`), fullPage: true })
  }
  console.log(JSON.stringify({ route, width, slots: data.frames.length, bad: data.frames.filter((frame) => !frame.loaded || frame.src !== frame.expected || frame.fit !== "contain" || frame.outsideViewport).length, horizontalOverflow: data.horizontalOverflow }))
}
try {
  const categories = ["cloud-servers", "on-premises-servers", "erp-solutions", "database-platform", "analytics-bi", "industry-solutions", "add-ons-tools"]
  const routes = ["/", "/products", "/products/category/cloud-servers", "/products/category/on-premises-servers", `/products/${products[0].slug}`, "/search?q=SAP", "/account/favorites"]
  for (const width of [360, 390, 430, 768, 1024, 1440]) {
    for (const route of routes) await inspect(route, width, width === 390 || width === 1440)
  }
  for (const category of categories.slice(2)) await inspect(`/products/category/${category}`, 1440)
  for (const product of products.slice(1)) await inspect(`/products/${product.slug}`, 1440)
  const failures = results.filter((result) => result.status !== 200 || result.frames.some((frame) => !frame.loaded || frame.src !== frame.expected || frame.fit !== "contain" || frame.outsideViewport))
  const report = { baseUrl, viewports: [360, 390, 430, 768, 1024, 1440], checks: results.length, results, errors, warnings, failedRequests, imageResponses: [...imageResponses.values()], failures: failures.length }
  fs.writeFileSync(path.join(output, "results.json"), `${JSON.stringify(report, null, 2)}\n`)
  console.log(JSON.stringify({ checks: results.length, failures: failures.length, errors: errors.length, warnings: warnings.length, failedImageRequests: failedRequests.length }))
  if (failures.length || errors.length || failedRequests.length) process.exitCode = 1
} finally {
  await browser.close()
}
