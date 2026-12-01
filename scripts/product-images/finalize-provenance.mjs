import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import assert from "node:assert/strict"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
const directory = path.join(root, "scripts/product-images")
const logs = ["generation-provenance.json", ...fs.readdirSync(directory).filter((file) => /^generation-provenance-\d+\.json$/.test(file))]
const bySource = new Map()
for (const file of logs) {
  const entries = JSON.parse(fs.readFileSync(path.join(directory, file), "utf8"))
  for (const entry of entries) bySource.set(entry.source, { ...entry, status: entry.status ?? "accepted" })
}
const records = [...bySource.values()]
const accepted = records.filter((entry) => entry.status === "accepted")
assert.equal(accepted.length, 53, "Exactly one accepted generation per product")
for (const entry of accepted) {
  const original = fs.readFileSync(entry.source)
  const integrated = fs.readFileSync(path.join(root, "public/images/generated/products", entry.filename))
  const digest = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex")
  assert.equal(digest(integrated), digest(original), `Preserved original bytes: ${entry.filename}`)
}
fs.writeFileSync(path.join(directory, "generation-provenance.json"), `${JSON.stringify(records, null, 2)}\n`)
console.log(JSON.stringify({ accepted: accepted.length, rejected: records.length - accepted.length, attempts: records.length, originalBytesPreserved: true }))
