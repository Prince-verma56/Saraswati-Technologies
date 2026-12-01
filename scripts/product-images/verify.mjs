import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"))
const source = fs.readFileSync(path.join(root, "data/catalogue/products-data.ts"), "utf8")
const products = JSON.parse(source.slice(source.indexOf("= [") + 2, source.lastIndexOf("]") + 1))
const directions = read("scripts/product-images/art-direction.json")
const reviewed = read("scripts/product-images/reviewed.json")
const quality = read("brain/06-execution/product-image-qa/quality.json")
const mapSource = fs.readFileSync(path.join(root, "data/catalogue/product-images.ts"), "utf8")
const mapping = Object.fromEntries([...mapSource.matchAll(/  "([^"]+)": "([^"]+)",/g)].map((match) => [match[1], match[2]]))
assert.equal(new Set(products.map((product) => product.slug)).size, products.length, "Unique catalogue slugs")
assert.equal(directions.length, products.length, "Plan covers catalogue")
assert.equal(new Set(reviewed).size, products.length, "Every product has one reviewed asset")
assert.equal(quality.length, products.length, "No missing or extra runtime PNGs")
assert.equal(Object.keys(mapping).length, products.length, "Every canonical product mapped")
assert.equal(new Set(quality.map((entry) => entry.sha256)).size, products.length, "Distinct image bytes for every planned product")
for (const product of products) {
  const direction = directions.find(([slug]) => slug === product.slug)
  assert.ok(direction, `Planned concept for ${product.slug}`)
  const filename = direction[1] ?? `${product.slug}.png`
  assert.equal(mapping[product.slug], `/images/generated/products/${filename}`, `Correct mapping: ${product.slug}`)
  assert.ok(reviewed.includes(filename), `Visual review: ${filename}`)
  const image = quality.find((entry) => entry.filename === filename)
  assert.ok(image?.format === "png" && image.width >= 1024 && image.height >= 1024, `PNG validity: ${filename}`)
  assert.ok(image.hasAlpha && image.transparentPixelRatio > 0, `Actual transparency: ${filename}`)
  assert.ok(image.edgeClearance > 0, `No visible subject touching canvas edges: ${filename}`)
}
console.log(`Verified ${products.length} canonical mappings, distinct valid PNGs, actual transparency and manual-review records.`)
