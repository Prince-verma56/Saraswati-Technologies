import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import { fileURLToPath } from "node:url"
import sharp from "sharp"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
const directory = path.join(root, "public/images/generated/products")
const qaDirectory = path.join(root, "brain/06-execution/product-image-qa")
fs.mkdirSync(qaDirectory, { recursive: true })
const files = fs.readdirSync(directory).filter((file) => file.endsWith(".png")).sort()
const reviewed = new Set(JSON.parse(fs.readFileSync(path.join(root, "scripts/product-images/reviewed.json"), "utf8")))
const results = []
for (const file of files) {
  const source = fs.readFileSync(path.join(directory, file))
  if (!source.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    throw new Error(`${file}: invalid PNG signature`)
  }
  const metadata = await sharp(source).metadata()
  if (metadata.format !== "png" || metadata.width < 1024 || metadata.height < 1024) {
    throw new Error(`${file}: expected PNG at least 1024x1024`)
  }
  const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let transparentPixels = 0
  let translucentPixels = 0
  let left = info.width, top = info.height, right = 0, bottom = 0
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const alpha = data[(y * info.width + x) * info.channels + 3]
      if (alpha === 0) transparentPixels++
      else if (alpha < 255) translucentPixels++
      if (alpha > 32) {
        left = Math.min(left, x); right = Math.max(right, x)
        top = Math.min(top, y); bottom = Math.max(bottom, y)
      }
    }
  }
  const pixels = info.width * info.height
  results.push({
    filename: file, format: metadata.format, width: metadata.width, height: metadata.height,
    bytes: source.length, colourSpace: metadata.space, hasAlpha: metadata.hasAlpha,
    transparentPixelRatio: Number((transparentPixels / pixels).toFixed(4)),
    translucentPixelRatio: Number((translucentPixels / pixels).toFixed(4)),
    visibleBoundsAtAlpha32: { left, top, right, bottom },
    edgeClearance: Math.min(left, top, info.width - 1 - right, info.height - 1 - bottom),
    sha256: crypto.createHash("sha256").update(source).digest("hex"),
    visualReview: reviewed.has(file) ? "accepted" : "pending",
  })
}
const xml = (value) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
const pageSize = 8
for (let start = 0; start < files.length; start += pageSize) {
  const group = files.slice(start, start + pageSize)
  const composites = []
  for (let index = 0; index < group.length; index++) {
    const file = group[index]
    const left = (index % 4) * 300
    const top = Math.floor(index / 4) * 310
    composites.push({ input: await sharp(path.join(directory, file)).resize(260, 260, { fit: "contain" }).png().toBuffer(), left: left + 20, top: top + 5 })
    const caption = file.replace(".png", "")
    const label = `<svg width="300" height="40"><text x="150" y="18" text-anchor="middle" font-family="Arial" font-size="11" fill="#111a3a">${xml(caption)}</text></svg>`
    composites.push({ input: Buffer.from(label), left, top: top + 270 })
  }
  await sharp({ create: { width: 1200, height: Math.ceil(group.length / 4) * 310, channels: 4, background: "#f7f9ff" } })
    .composite(composites).png().toFile(path.join(qaDirectory, `sheet-${String(start / pageSize + 1).padStart(2, "0")}.png`))
}
fs.writeFileSync(path.join(qaDirectory, "quality.json"), `${JSON.stringify(results, null, 2)}\n`)
console.log(JSON.stringify({ validPngs: results.length, actualTransparency: results.filter((r) => r.transparentPixelRatio > 0).length, smallestEdgeClearance: Math.min(...results.map((r) => r.edgeClearance)), qaDirectory }))
