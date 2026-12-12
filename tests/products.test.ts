import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { eq } from "drizzle-orm"
import { DEFAULT_PRODUCT_INPUT, productInputSchema, type ProductInput } from "@/lib/admin/validation/product"
import { slugify } from "@/lib/admin/validation/editorial"
import { getDb } from "@/lib/server/db/client"
import { productImages, products } from "@/lib/server/db/schema"
import {
  createProduct,
  deleteProduct,
  duplicateProduct,
  getProduct,
  readPublishedProduct,
  readPublishedProducts,
  setProductStatus,
  updateProduct,
} from "@/lib/server/services/product-service"
import { createAdmin, rejectsWith } from "./helpers"

/**
 * Products, from the admin form to the public reader.
 *
 * ## The bug these exist to stop coming back
 *
 * A product could be created, published, and verified present in PostgreSQL —
 * and still 404 on its public page, because the public route resolved slugs
 * against a TypeScript array compiled into the bundle rather than asking the
 * database. Every test below that reads through `readPublishedProduct` is
 * really asserting the same thing: *what the administrator saved is what the
 * public reader returns*. A test that only checked the row would have passed
 * throughout the entire period the site was broken.
 */

const unique = () => Math.random().toString(36).slice(2, 8)

const product = (overrides: Partial<ProductInput> = {}): ProductInput => ({
  ...DEFAULT_PRODUCT_INPUT,
  title: "Test SAP Environment",
  slug: `test-sap-environment-${unique()}`,
  shortDescription: "A hosted environment created by the product test suite.",
  fullDescription: "Longer description.",
  category: "ERP Solutions",
  deployment: "Cloud",
  primaryImage: "/images/generated/products/sap-s4hana.png",
  status: "draft",
  ...overrides,
})

describe("product persistence", () => {
  it("saves every field the admin form owns, and reads them back", async () => {
    const admin = await createAdmin("super")
    const draft = product({
      subtitle: "Dedicated instance",
      sku: `SKU-${unique()}`,
      features: ["Pre-configured kernel", "SSL remote access"],
      specifications: [
        { label: "Memory", value: "64 GB" },
        { label: "Storage", value: "1 TB NVMe" },
      ],
      requirements: ["A modern browser"],
      badge: "new",
      featured: true,
      deliveryEstimate: "24-48 hours",
      seoTitle: "Test SEO title",
      seoDescription: "Test SEO description",
    })
    const id = await createProduct(admin, productInputSchema.parse(draft))

    const saved = await getProduct(id)
    assert.ok(saved, "the product is readable after creation")
    assert.equal(saved!.input.title, draft.title)
    // The schema upper-cases a SKU, so two administrators typing the same
            // reference in different cases cannot create two of them.
    assert.equal(saved!.input.sku, draft.sku!.toUpperCase())
    assert.equal(saved!.input.subtitle, "Dedicated instance")
    assert.deepEqual(saved!.input.features, draft.features)
    assert.deepEqual(saved!.input.specifications, draft.specifications)
    // The admin form keeps an ordered list; the public reader flattens it to a
    // map, and both sides must agree about the same two facts.
    assert.equal(saved!.input.badge, "new")
    assert.equal(saved!.input.featured, true)
    assert.equal(saved!.input.seoTitle, "Test SEO title")

    const [row] = await getDb().select().from(products).where(eq(products.id, id))
    assert.equal(row.createdById, admin.user.id, "the author is recorded")
    assert.equal(row.updatedById, admin.user.id)
    assert.ok(row.createdAt, "created timestamp is set")
  })

  it("stores the gallery as related rows, in order", async () => {
    const admin = await createAdmin("super")
    const id = await createProduct(
      admin,
      productInputSchema.parse(
        product({
          gallery: [
            { mediaRef: "/images/generated/products/sap-hana.png", altText: "First" },
            { mediaRef: "/images/generated/products/sap-ecc.png", altText: "Second" },
          ],
        })
      )
    )
    const rows = await getDb().select().from(productImages).where(eq(productImages.productId, id))
    assert.equal(rows.length, 2)
    assert.deepEqual(
      rows.sort((a, b) => a.position - b.position).map((image) => image.altText),
      ["First", "Second"]
    )
  })
})

describe("product slugs", () => {
  it("builds a URL-safe slug from a product name with punctuation", () => {
    assert.equal(slugify("SAP S/4HANA 2025 with Fiori"), "sap-s-4hana-2025-with-fiori")
    assert.equal(slugify("  Spaced   Out  "), "spaced-out")
    assert.equal(slugify("Ünïcôde & Symbols!"), "unicode-and-symbols")
  })

  it("refuses a duplicate slug rather than silently making a second one", async () => {
    const admin = await createAdmin("super")
    const first = product({ status: "draft" })
    await createProduct(admin, productInputSchema.parse(first))
    await rejectsWith(createProduct(admin, productInputSchema.parse(product({ slug: first.slug }))), "conflict")
  })

  it("keeps the slug the public route uses identical to the stored one", async () => {
    const admin = await createAdmin("super")
    const draft = product({ status: "published" })
    const id = await createProduct(admin, productInputSchema.parse(draft))

    const [row] = await getDb().select().from(products).where(eq(products.id, id))
    const live = await readPublishedProduct(draft.slug)
    assert.equal(row.slug, draft.slug)
    assert.equal(live?.slug, row.slug, "the reader resolves exactly the stored slug")
  })

  it("preserves the slug across an ordinary edit", async () => {
    const admin = await createAdmin("super")
    const draft = product()
    const id = await createProduct(admin, productInputSchema.parse(draft))
    await updateProduct(admin, id, productInputSchema.parse({ ...draft, shortDescription: "Reworded." }))
    const saved = await getProduct(id)
    assert.equal(saved!.input.slug, draft.slug, "editing copy does not move the URL")
  })

  it("gives a duplicate its own slug", async () => {
    const admin = await createAdmin("super")
    const draft = product()
    const id = await createProduct(admin, productInputSchema.parse(draft))
    const copyId = await duplicateProduct(admin, id)
    const copy = await getProduct(copyId)
    assert.notEqual(copy!.input.slug, draft.slug)
    assert.equal(copy!.input.status, "draft", "a duplicate never inherits published state")
  })
})

describe("publication", () => {
  it("withholds a draft from the public reader and releases it on publish", async () => {
    const admin = await createAdmin("super")
    const draft = product({ status: "draft" })
    const id = await createProduct(admin, productInputSchema.parse(draft))

    assert.equal(await readPublishedProduct(draft.slug), null, "a draft is not public")
    assert.equal(
      (await readPublishedProducts()).some((entry) => entry.slug === draft.slug),
      false,
      "and it is not in the catalogue"
    )

    await setProductStatus(admin, id, "published")

    const live = await readPublishedProduct(draft.slug)
    assert.ok(live, "publishing makes the detail reader return it")
    assert.equal(live!.title, draft.title)
    assert.ok(
      (await readPublishedProducts()).some((entry) => entry.slug === draft.slug),
      "and the catalogue contains it"
    )

    const [row] = await getDb().select().from(products).where(eq(products.id, id))
    assert.equal(row.status, "published")
    assert.ok(row.publishedAt, "the publication timestamp is recorded")
  })

  it("takes a product off the public site when unpublished, without losing it", async () => {
    const admin = await createAdmin("super")
    const draft = product({ status: "published" })
    const id = await createProduct(admin, productInputSchema.parse(draft))
    assert.ok(await readPublishedProduct(draft.slug))

    await setProductStatus(admin, id, "draft")
    assert.equal(await readPublishedProduct(draft.slug), null, "the public page is gone")
    assert.ok(await getProduct(id), "the product itself still exists for the administrator")
  })

  it("keeps an archived product out of the catalogue", async () => {
    const admin = await createAdmin("super")
    const draft = product({ status: "published" })
    const id = await createProduct(admin, productInputSchema.parse(draft))
    await setProductStatus(admin, id, "archived")

    assert.equal(await readPublishedProduct(draft.slug), null)
    assert.equal((await readPublishedProducts()).some((entry) => entry.slug === draft.slug), false)
    assert.ok(await getProduct(id), "archiving preserves the record")
  })

  it("refuses to publish a product a card could not render", async () => {
    const withoutImage = productInputSchema.safeParse(product({ status: "published", primaryImage: null }))
    assert.equal(withoutImage.success, false)
    assert.match(withoutImage.error!.issues.map((issue) => issue.message).join(" "), /needs a main image/)

    const withoutDescription = productInputSchema.safeParse(product({ status: "published", shortDescription: "" }))
    assert.equal(withoutDescription.success, false)
    assert.match(withoutDescription.error!.issues.map((issue) => issue.message).join(" "), /short description/)

    // The same fields are optional while it is only a draft.
    assert.equal(productInputSchema.safeParse(product({ status: "draft", primaryImage: null, shortDescription: "" })).success, true)
  })
})

describe("the public reader", () => {
  it("returns null for a slug that was never a product", async () => {
    assert.equal(await readPublishedProduct(`absent-${unique()}`), null)
  })

  it("carries the fields the detail page and its metadata need", async () => {
    const admin = await createAdmin("super")
    const draft = product({
      status: "published",
      features: ["Pre-configured kernel"],
      specifications: [{ label: "Memory", value: "64 GB" }],
      seoTitle: "Custom title",
      seoDescription: "Custom description",
    })
    const id = await createProduct(admin, productInputSchema.parse(draft))
    void id

    const live = await readPublishedProduct(draft.slug)
    assert.ok(live)
    assert.equal(live!.category, "ERP Solutions")
    assert.equal(live!.deployment, "Cloud")
    assert.equal(live!.primaryImage, "/images/generated/products/sap-s4hana.png")
    assert.deepEqual(live!.features, ["Pre-configured kernel"])
    assert.deepEqual(live!.specifications, { Memory: "64 GB" })
    assert.equal(live!.seoTitle, "Custom title")
    assert.equal(live!.seoDescription, "Custom description")
  })

  it("reflects an edit on the very next read", async () => {
    const admin = await createAdmin("super")
    const draft = product({ status: "published" })
    const id = await createProduct(admin, productInputSchema.parse(draft))

    await updateProduct(admin, id, productInputSchema.parse({ ...draft, shortDescription: "Updated copy." }))
    const live = await readPublishedProduct(draft.slug)
    assert.equal(live?.shortDescription, "Updated copy.")
  })
})

describe("destructive operations", () => {
  it("deletes a product that no order depends on", async () => {
    const admin = await createAdmin("super")
    const draft = product()
    const id = await createProduct(admin, productInputSchema.parse(draft))
    await deleteProduct(admin, id)
    assert.equal(await getProduct(id), null)
  })
})
