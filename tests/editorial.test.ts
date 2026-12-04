import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { eq } from "drizzle-orm"
import type { CaseStudyData, JobData, ServiceData } from "@/lib/admin/validation/editorial"
import { DEFAULT_SERVICE_PRICING_INPUT } from "@/lib/admin/validation/pricing"
import { getDb } from "@/lib/server/db/client"
import { mediaAssets } from "@/lib/server/db/schema"
import { createCaseStudy, publishCaseStudy, readPublishedCaseStudies, updateCaseStudy } from "@/lib/server/services/case-study-service"
import { todayIso } from "@/lib/server/services/editorial-shared"
import { createJob, publishJob, readOpenJobs, transitionJob, updateJob } from "@/lib/server/services/job-service"
import {
  createService,
  deleteService,
  findServiceRedirect,
  publishService,
  readPublishedServiceBySlug,
  readPublishedServices,
  reorderServices,
  updateService,
} from "@/lib/server/services/service-catalog"
import { createAdmin, rejectsWith } from "./helpers"

async function image(altText = "Server room") {
  const [row] = await getDb()
    .insert(mediaAssets)
    .values({ provider: "static", storageKey: `/images/test-${Math.random().toString(36).slice(2)}.png`, fileName: "test.png", displayName: "Test", altText, mimeType: "image/png", sizeBytes: 10, width: 10, height: 10 })
    .returning({ id: mediaAssets.id })
  return row.id
}

const service = (overrides: Partial<ServiceData> = {}): ServiceData => ({
  title: "Managed backups",
  slug: `managed-backups-${Math.random().toString(36).slice(2, 7)}`,
  category: "Backup & recovery",
  shortDescription: "Scheduled backups for hosted systems.",
  fullDescription: "",
  coverImageId: null,
  gallery: [],
  keyFeatures: ["Scheduled database backups"],
  technicalScope: [],
  layout: "split",
  pricing: DEFAULT_SERVICE_PRICING_INPUT,
  ...overrides,
})

describe("services", () => {
  it("creates drafts, enforces required fields and alt text, then publishes", async () => {
    const editor = await createAdmin("editor")
    const draft = service()
    const id = await createService(editor, draft)
    assert.equal((await readPublishedServices()).some((item) => item.slug === draft.slug), false, "drafts are private")
    await rejectsWith(publishService(editor, id), "invalid", /required/)
    const noAlt = await image("")
    await updateService(editor, id, { ...draft, coverImageId: noAlt })
    await rejectsWith(publishService(editor, id), "invalid", /images need attention/)
    await updateService(editor, id, { ...draft, coverImageId: await image() })
    await publishService(editor, id)
    const live = await readPublishedServiceBySlug(draft.slug)
    assert.equal(live?.title, draft.title)
    assert.equal(live?.id, id, "public snapshots carry their id")
  })

  it("rejects duplicate slugs and redirects old slugs after a rename", async () => {
    const editor = await createAdmin("editor")
    const first = service()
    await createService(editor, first)
    await rejectsWith(createService(editor, { ...first, title: "Another" }), "conflict", /slug/)

    const original = service({ coverImageId: await image() })
    const id = await createService(editor, original)
    await publishService(editor, id)
    const renamed = { ...original, slug: `${original.slug}-renamed` }
    await updateService(editor, id, renamed)
    const result = await publishService(editor, id)
    assert.equal(result.slugChangedFrom, original.slug)
    assert.equal(await findServiceRedirect(original.slug), renamed.slug)
  })

  it("reorders, and soft-deletes so the slug can be reused", async () => {
    const superAdmin = await createAdmin("super")
    const a = service({ coverImageId: await image() })
    const b = service({ coverImageId: await image() })
    const idA = await createService(superAdmin, a)
    const idB = await createService(superAdmin, b)
    await publishService(superAdmin, idA)
    await publishService(superAdmin, idB)
    await reorderServices(superAdmin, [idB, idA])
    const order = (await readPublishedServices()).map((item) => item.id).filter((itemId) => itemId === idA || itemId === idB)
    assert.deepEqual(order, [idB, idA])
    await deleteService(superAdmin, idA)
    assert.equal(await readPublishedServiceBySlug(a.slug), null)
    await createService(superAdmin, { ...a, title: "Recreated" })
  })
})

describe("case studies", () => {
  it("never names a client without recorded approval", async () => {
    const editor = await createAdmin("editor")
    const data: CaseStudyData = {
      title: "HANA migration",
      slug: `hana-${Math.random().toString(36).slice(2, 7)}`,
      clientName: "Example Client Pvt Ltd",
      clientDisplayApproved: false,
      industry: "Manufacturing",
      brief: "Moved an ERP landscape to HANA.",
      challenge: "Ageing infrastructure.",
      scopeOfWork: "",
      solution: "Planned migration with rehearsals.",
      outcome: "",
      coverImageId: await image(),
      gallery: [{ mediaId: await image(), caption: "Racks" }],
      supportingLinks: [],
    }
    const id = await createCaseStudy(editor, data)
    await rejectsWith(publishCaseStudy(editor, id), "invalid")
    await updateCaseStudy(editor, id, { ...data, clientDisplayApproved: true })
    await publishCaseStudy(editor, id)
    const [published] = (await readPublishedCaseStudies()).filter((item) => item.slug === data.slug)
    assert.equal(published.clientName, "Example Client Pvt Ltd")
    assert.equal(published.gallery.length, 1)
  })
})

describe("careers", () => {
  const job = (overrides: Partial<JobData> = {}): JobData => ({
    title: "SAP Basis Consultant",
    slug: `basis-${Math.random().toString(36).slice(2, 7)}`,
    department: "Operations",
    location: "Sri Ganganagar",
    employmentType: "full_time",
    experience: "3+ years",
    description: "Run hosted SAP landscapes.",
    responsibilities: ["Monitor systems"],
    requiredSkills: ["SAP Basis"],
    applicationInstructions: "E-mail your CV.",
    deadline: null,
    ...overrides,
  })

  it("lists only open positions: closed, archived and expired listings are hidden", async () => {
    const editor = await createAdmin("editor")
    const open = await createJob(editor, job())
    const closing = await createJob(editor, job())
    const expiring = await createJob(editor, job())
    for (const id of [open, closing, expiring]) await publishJob(editor, id)
    await transitionJob(editor, closing, "close")
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)
    await getDb().update((await import("@/lib/server/db/schema")).jobListings).set({ deadline: yesterday }).where(eq((await import("@/lib/server/db/schema")).jobListings.id, expiring))
    const ids = (await readOpenJobs()).map((item) => item.id)
    assert.ok(ids.includes(open))
    assert.ok(!ids.includes(closing), "closed listings are not open opportunities")
    assert.ok(!ids.includes(expiring), "past-deadline listings are hidden")
    await publishJob(editor, closing)
    assert.ok((await readOpenJobs()).some((item) => item.id === closing), "a closed listing can be reopened")
    await transitionJob(editor, closing, "archive")
    assert.ok(!(await readOpenJobs()).some((item) => item.id === closing))
  })

  it("refuses to publish with a past deadline or missing content", async () => {
    const editor = await createAdmin("editor")
    const id = await createJob(editor, job({ description: "" }))
    await rejectsWith(publishJob(editor, id), "invalid")
    await updateJob(editor, id, job({ deadline: "2000-01-01" }))
    await rejectsWith(publishJob(editor, id), "invalid")
    assert.ok(todayIso() > "2000-01-01")
  })
})
