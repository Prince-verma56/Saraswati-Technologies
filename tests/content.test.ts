import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { homePage } from "@/lib/cms/pages/home"
import { getDb } from "@/lib/server/db/client"
import { listRevisions } from "@/lib/server/services/revisions"
import {
  discardPageDraft,
  ensurePageRows,
  getPageForEdit,
  publishPage,
  readPageSections,
  restorePageRevision,
  saveSectionDraft,
  saveSectionLayout,
  unpublishPage,
} from "@/lib/server/services/page-service"
import { createAdmin, rejectsWith } from "./helpers"

async function heroOf(draft: boolean) {
  const sections = await readPageSections("home", { draft })
  return sections?.find((section) => section.key === "hero")
}

describe("structured page content", () => {
  it("seeds verified defaults as the live version of existing pages", async () => {
    await ensurePageRows(getDb())
    const hero = await heroOf(false)
    assert.equal((hero?.data as { badge: string }).badge, homePage.sections[0].defaults.badge)
    assert.equal(await readPageSections("industries", { draft: false }), null, "a page without verified content stays offline")
  })

  it("keeps drafts private until publish, then records a revision", async () => {
    const editor = await createAdmin("editor")
    const page = await getPageForEdit("home")
    const hero = page!.sections.find((section) => section.key === "hero")!
    await saveSectionDraft(editor, { pageKey: "home", sectionKey: "hero", data: { ...hero.data, description: "Draft description for review." }, visible: true, version: hero.version })
    assert.equal((await heroOf(true))?.data.description, "Draft description for review.")
    assert.notEqual((await heroOf(false))?.data.description, "Draft description for review.", "the public version is unchanged")
    const before = (await listRevisions("page", "home")).length
    const { revision } = await publishPage(editor, "home")
    assert.equal((await heroOf(false))?.data.description, "Draft description for review.")
    assert.equal((await listRevisions("page", "home")).length, before + 1)
    assert.ok(revision >= 1)
  })

  it("rejects a stale editor (optimistic concurrency)", async () => {
    const editor = await createAdmin("editor")
    const page = await getPageForEdit("contact")
    const intro = page!.sections.find((section) => section.key === "intro")!
    await saveSectionDraft(editor, { pageKey: "contact", sectionKey: "intro", data: intro.data, visible: true, version: intro.version })
    await rejectsWith(saveSectionDraft(editor, { pageKey: "contact", sectionKey: "intro", data: intro.data, visible: true, version: intro.version }), "conflict")
  })

  it("validates fields on save and required fields on publish", async () => {
    const editor = await createAdmin("editor")
    const page = await getPageForEdit("industries")
    const intro = page!.sections.find((section) => section.key === "intro")!
    await rejectsWith(saveSectionDraft(editor, { pageKey: "industries", sectionKey: "intro", data: { heading: "x".repeat(500) }, visible: true, version: intro.version }), "invalid")
    await rejectsWith(publishPage(editor, "industries"), "invalid", /required fields/)
    const cta = (await getPageForEdit("home"))!.sections.find((section) => section.key === "cta")!
    await rejectsWith(saveSectionDraft(editor, { pageKey: "home", sectionKey: "cta", data: { ...cta.data, ctaHref: "javascript:alert(1)" }, visible: true, version: cta.version }), "invalid")
  })

  it("supports ordering and visibility, but keeps locked sections fixed", async () => {
    const editor = await createAdmin("editor")
    const keys = homePage.sections.map((section) => section.key)
    const reordered = [keys[0], keys[1], ...keys.slice(2).reverse()].map((key) => ({ key, visible: key !== "testimonials" }))
    await saveSectionLayout(editor, { pageKey: "home", sections: reordered })
    const draft = await readPageSections("home", { draft: true })
    assert.deepEqual(draft!.map((section) => section.key), reordered.map((section) => section.key))
    assert.equal(draft!.find((section) => section.key === "testimonials")?.visible, false)
    await rejectsWith(saveSectionLayout(editor, { pageKey: "home", sections: [...reordered].reverse() }), "invalid", /fixed position/)
  })

  it("restores a revision into the draft, discards drafts and unpublishes", async () => {
    const editor = await createAdmin("editor")
    const [latest] = await listRevisions("page", "home")
    await restorePageRevision(editor, "home", latest.id)
    await discardPageDraft(editor, "home")
    const draft = await readPageSections("home", { draft: true })
    const live = await readPageSections("home", { draft: false })
    assert.deepEqual(draft!.map((section) => [section.key, section.visible]), live!.map((section) => [section.key, section.visible]))
    await unpublishPage(editor, "home")
    assert.equal(await readPageSections("home", { draft: false }), null, "unpublished pages fall back to built-in content")
    await publishPage(editor, "home")
  })
})
