/**
 * Writes every template to an HTML file so the design can be opened in a
 * browser without sending anything.
 *
 * Run: npm run mail:preview            (all templates, plus an index)
 *      npm run mail:preview -- --only payment_successful
 *
 * Output goes to a git-ignored folder. Nothing is sent, no database row is
 * written, and the sample data is the same rehearsal data the admin preview
 * uses — "Demo Customer" at example.com, references prefixed DEMO.
 */
import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { loadLocalEnv } from "../lib/load-env"

loadLocalEnv()

const OUT = path.resolve(".preview/email")

async function main() {
  const { EMAIL_TEMPLATES } = await import("@/lib/email/catalogue")
  const { BRAND_LOGO_PUBLIC_PATH } = await import("@/lib/server/email/brand")
  const { demoContentFor, demoPlaceholders } = await import("@/lib/server/email/samples")
  const { prepareTemplate } = await import("@/lib/server/email/service")

  const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null
  const templates = EMAIL_TEMPLATES.filter((template) => !only || template.key === only)

  await mkdir(OUT, { recursive: true })

  const written: { key: string; name: string; file: string }[] = []
  for (const template of templates) {
    const prepared = await prepareTemplate(template.key, demoPlaceholders(), {
      content: demoContentFor(template),
      logoSrc: BRAND_LOGO_PUBLIC_PATH,
    })
    if (!prepared) continue
    const file = `${template.key}.html`
    await writeFile(path.join(OUT, file), prepared.html, "utf8")
    await writeFile(path.join(OUT, `${template.key}.txt`), prepared.text, "utf8")
    written.push({ key: template.key, name: template.name, file })
    console.log(`  ${template.key.padEnd(24)} ${(prepared.html.length / 1024).toFixed(1)} KB`)
  }

  const index = `<!doctype html><meta charset="utf-8"><title>E-mail previews</title>
<body style="margin:0;font-family:system-ui,sans-serif;background:#eef2fa;color:#0b1b3d">
<div style="max-width:980px;margin:0 auto;padding:28px 18px">
<h1 style="font-size:20px;margin:0 0 4px">Transactional e-mail previews</h1>
<p style="margin:0 0 20px;color:#44506b;font-size:13px">Rendered with sample data. Nothing here was sent.</p>
${written
  .map(
    (item) => `<section style="margin:0 0 26px">
<h2 style="font-size:14px;margin:0 0 8px">${item.name} <code style="font-weight:400;color:#7a86a1">${item.key}</code></h2>
<iframe src="./${item.file}" style="width:100%;height:760px;border:1px solid #e3eaf7;border-radius:12px;background:#fff"></iframe>
</section>`
  )
  .join("\n")}
</div></body>`
  await writeFile(path.join(OUT, "index.html"), index, "utf8")

  console.log(`\n${written.length} preview(s) written to ${OUT}`)
  console.log(`Open ${path.join(OUT, "index.html")}`)
  console.log("Serve the project (npm run dev) first if you want the product images and logo to load.")
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("preview failed:", error instanceof Error ? error.message : error)
    process.exit(1)
  })
