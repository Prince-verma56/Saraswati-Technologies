/**
 * Builds the small product thumbnails that transactional e-mail attaches.
 *
 * Run: npm run media:email-thumbnails
 *
 * The catalogue renders are 1–1.5 MB each: fine for a web page with lazy
 * loading, impossible to attach to an e-mail. These are 152px wide (2x the
 * 76px the card draws them at) and land around 10 KB, cheap enough to travel
 * with every message. Travelling with the message is the point: a linked image
 * depends on the reader's client loading remote content and on the site being
 * publicly reachable, and neither is true in development.
 *
 * Idempotent. Re-run it after adding or replacing a product render.
 */
import { mkdir, readdir, stat } from "node:fs/promises"
import path from "node:path"

const SOURCE = path.resolve("public/images/generated/products")
const TARGET = path.resolve("public/images/email/products")
const WIDTH = 152

// sharp arrives with Next's image optimiser rather than as a declared
// dependency, so this build step is optional by design: without it the e-mail
// cards fall back to their branded monogram tiles and nothing is broken.
let sharp
try {
  sharp = (await import("sharp")).default
} catch {
  console.error("sharp is not available; thumbnails were not built.")
  console.error("The e-mail design falls back to branded monogram tiles, so nothing breaks.")
  process.exit(1)
}

await mkdir(TARGET, { recursive: true })
const files = (await readdir(SOURCE)).filter((file) => /\.(png|jpe?g|webp)$/i.test(file))

let bytes = 0
for (const file of files) {
  const info = await sharp(path.join(SOURCE, file))
    .resize({ width: WIDTH, withoutEnlargement: true })
    .png({ compressionLevel: 9, palette: true })
    .toFile(path.join(TARGET, `${path.parse(file).name}.png`))
  bytes += info.size
}

const sizes = await Promise.all(
  (await readdir(TARGET)).map(async (file) => (await stat(path.join(TARGET, file))).size)
)
console.log(
  `${files.length} thumbnail(s) at ${WIDTH}px · ${(bytes / 1024).toFixed(0)} KB total · largest ${(Math.max(0, ...sizes) / 1024).toFixed(1)} KB`
)
