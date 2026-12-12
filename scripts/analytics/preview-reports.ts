/**
 * Prints what the analytics dashboard would render, from the real database.
 *
 * Run: npm run analytics:preview -- [visitor|internal|bot]
 *
 * A way to check the reporting layer without an admin session: these are the
 * same functions the pages call, with the same arguments. Read-only.
 */
import { loadLocalEnv } from "../lib/load-env"

loadLocalEnv()

const seconds = (ms: number) => `${Math.round(ms / 1000)}s`

async function main() {
  const classification = (process.argv[2] ?? "visitor") as "visitor" | "internal" | "bot"
  const { resolveRange, previousRange, growth } = await import("@/lib/server/analytics/ranges")
  const {
    overviewMetrics,
    dailyTraffic,
    topPages,
    sectionEngagement,
    clickAnalytics,
    conversionFunnel,
    classificationCounts,
    productAnalytics,
    sessionBreakdown,
  } = await import("@/lib/server/analytics/reports")
  const { readAnalyticsSettings } = await import("@/lib/server/services/settings-service")

  const settings = await readAnalyticsSettings()
  const rangeKey = (process.argv[3] ?? "30d") as "30d"
  const range = resolveRange(rangeKey, settings.reportingTimezone)
  const options = { range, classification }

  console.log(`Reporting timezone : ${settings.reportingTimezone}`)
  console.log(`Range              : ${range.label}`)
  console.log(`Traffic            : ${classification}\n`)

  const counts = await classificationCounts(range)
  console.log("── sessions by classification ──────────────────────────────")
  for (const [key, value] of Object.entries(counts)) console.log(`  ${key.padEnd(10)} ${value}`)

  const metrics = await overviewMetrics(options)
  const previous = await overviewMetrics({ range: previousRange(range), classification })
  console.log("\n── headline metrics ────────────────────────────────────────")
  console.log(`  unique visitors    ${metrics.visitors}  (growth: ${growth(metrics.visitors, previous.visitors) ?? "no earlier data"})`)
  console.log(`  sessions           ${metrics.sessions}`)
  console.log(`  page views         ${metrics.pageViews}`)
  console.log(`  events             ${metrics.events}`)
  console.log(`  pages per session  ${metrics.pagesPerSession}`)
  console.log(`  avg engaged        ${seconds(metrics.avgSessionEngagedMs)}`)
  console.log(`  total engaged      ${seconds(metrics.engagedMs)}`)

  const series = await dailyTraffic(options)
  console.log("\n── daily ───────────────────────────────────────────────────")
  for (const point of series) {
    console.log(`  ${point.day}  visitors ${point.visitors}  sessions ${point.sessions}  views ${point.pageViews}`)
  }

  const pages = await topPages(options, 10)
  console.log("\n── top pages ───────────────────────────────────────────────")
  for (const page of pages) {
    console.log(`  ${page.path.padEnd(14)} views ${String(page.pageViews).padEnd(3)} sessions ${String(page.sessions).padEnd(3)} avg ${seconds(page.avgEngagedMs)}`)
  }

  const sections = await sectionEngagement(options, 12)
  console.log("\n── section engagement ──────────────────────────────────────")
  if (sections.length === 0) console.log("  (none)")
  for (const section of sections) {
    console.log(
      `  ${section.id.padEnd(24)} total ${seconds(section.engagedMs).padEnd(6)} avg ${seconds(section.avgEngagedMs).padEnd(5)} reach ${section.reachPercent}%`
    )
  }

  const clicks = await clickAnalytics(options, 10)
  console.log("\n── clicks ──────────────────────────────────────────────────")
  if (clicks.length === 0) console.log("  (none)")
  for (const click of clicks) console.log(`  ${click.id.padEnd(26)} ${click.clicks} click(s), ${click.sessions} session(s)`)

  const products = await productAnalytics(options, 10)
  console.log("\n── products ───────────────────────────────────────────────")
  if (products.length === 0) console.log("  (none)")
  for (const product of products) {
    console.log(
      `  ${product.title.slice(0, 22).padEnd(24)} cards ${String(product.cardClicks).padEnd(3)} detail ${String(product.detailViews).padEnd(3)} bag ${String(product.addToBag).padEnd(3)} rate ${product.bagRate}%`
    )
  }

  const funnel = await conversionFunnel(options)
  console.log("\n── funnel (distinct sessions per stage) ────────────────────")
  for (const stage of funnel) {
    console.log(`  ${stage.label.padEnd(20)} ${String(stage.sessions).padEnd(4)} ${stage.conversionFromPrevious}% of previous`)
  }

  for (const dimension of ["source", "device", "browser"] as const) {
    const rows = await sessionBreakdown(options, dimension)
    console.log(`\n── by ${dimension} ─────────────────────────────────────────`)
    for (const row of rows) console.log(`  ${row.key.padEnd(12)} ${row.sessions}`)
  }

  const { closeDb } = await import("@/lib/server/db/client")
  const { closeRedis } = await import("@/lib/server/redis")
  await closeRedis()
  await closeDb()
}

main().catch((error) => {
  console.error("preview failed:", error instanceof Error ? error.message : error)
  process.exit(1)
})
