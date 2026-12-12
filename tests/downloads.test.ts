import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { eq } from "drizzle-orm"
import {
  installationDocumentInputSchema,
  softwarePackageInputSchema,
  type InstallationDocumentData,
  type SoftwarePackageData,
} from "@/lib/admin/validation/downloads"
import {
  driveFileDownloadUrl,
  driveFilePreviewUrl,
  driveFileViewUrl,
  driveFolderUrl,
  isApprovedDownloadUrl,
  parseDriveFileId,
  parseDriveFolderId,
} from "@/lib/downloads/drive"
import { detectPlatform, fileExtension, formatFileSize, isHandheld } from "@/lib/downloads/format"
import { getDb } from "@/lib/server/db/client"
import { downloadCategories, installationDocuments, softwarePackages, softwareReleases } from "@/lib/server/db/schema"
import { validateDocumentUpload } from "@/lib/server/downloads/pdf-validation"
import {
  createInstallationDocument,
  getInstallationDocument,
  publishInstallationDocument,
  readDocumentForDelivery,
  readPublishedDocuments,
  updateInstallationDocument,
} from "@/lib/server/services/installation-document-service"
import {
  archiveSoftwarePackage,
  createSoftwarePackage,
  deleteSoftwarePackage,
  ensureDownloadPackageRows,
  findPackageRedirect,
  listPackageReleases,
  publishSoftwarePackage,
  readPackageForResolution,
  readPublishedPackageBySlug,
  readPublishedPackages,
  unpublishSoftwarePackage,
  updateSoftwarePackage,
} from "@/lib/server/services/software-package-service"
import { createAdmin, rejectsWith } from "./helpers"

/**
 * The download centre.
 *
 * The tests that matter most here are not the CRUD ones. They are the three
 * promises the feature makes and could silently break: that a pasted link
 * cannot send a visitor off an approved host, that a restricted resource's
 * address never reaches a public reader, and that a guide nobody has read
 * cannot be published outside the panel.
 */

const unique = () => Math.random().toString(36).slice(2, 8)

const WINDOWS_FILE = "1Zbxj0vvtW85HZyNl5Dwu5RAW7yr61Tne"
const SHARED_FOLDER = "1c9hfV8X6mAFxSD6Pg7T-ok3kulLt8gPi"

const pkg = (overrides: Partial<SoftwarePackageData> = {}): SoftwarePackageData =>
  softwarePackageInputSchema.parse({
    name: "For Windows",
    slug: `for-windows-${unique()}`,
    summary: "The Windows installation package, supplied as a ZIP archive.",
    description: "",
    platform: "windows",
    categoryId: null,
    version: "",
    fileFormat: "ZIP",
    fileName: "For Windows.ZIP",
    fileSizeBytes: 586_596_001,
    releaseDate: null,
    fileUpdatedAt: null,
    systemRequirements: [],
    releaseNotes: "",
    installationNotes: "",
    driveFileId: WINDOWS_FILE,
    driveFolderId: SHARED_FOLDER,
    iconImageId: null,
    visibility: "public",
    publishFrom: null,
    ...overrides,
  })

const guide = (overrides: Partial<InstallationDocumentData> = {}): InstallationDocumentData =>
  installationDocumentInputSchema.parse({
    title: "Remote Desktop Login Procedure",
    slug: `remote-desktop-${unique()}`,
    description: "How to connect to your hosted system over remote desktop.",
    categoryId: null,
    platforms: ["windows"],
    source: "drive",
    driveFileId: WINDOWS_FILE,
    packageIds: [],
    pageCount: null,
    documentUpdatedAt: null,
    visibility: "public",
    securityReviewed: true,
    securityReviewNote: "",
    publishFrom: null,
    ...overrides,
  })

/** A minimal but genuinely parseable one-page PDF. */
function samplePdf(): Buffer {
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >>\nendobj\n",
  ]
  let body = "%PDF-1.4\n"
  const offsets: number[] = []
  for (const object of objects) {
    offsets.push(body.length)
    body += object
  }
  const xref = body.length
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets) body += `${String(offset).padStart(10, "0")} 00000 n \n`
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(body, "latin1")
}

// ── The link layer ──────────────────────────────────────────────────────────

describe("download links", () => {
  it("accepts every share form Drive hands out, and a bare id", () => {
    for (const input of [
      WINDOWS_FILE,
      `https://drive.google.com/file/d/${WINDOWS_FILE}/view?usp=drivesdk`,
      `https://drive.google.com/file/d/${WINDOWS_FILE}/view`,
      `https://drive.google.com/open?id=${WINDOWS_FILE}`,
      `https://drive.google.com/uc?export=download&id=${WINDOWS_FILE}`,
    ]) {
      assert.equal(parseDriveFileId(input), WINDOWS_FILE, `failed for ${input}`)
    }
  })

  it("refuses a folder link in the file field — the mistake it exists to catch", () => {
    assert.equal(parseDriveFileId(`https://drive.google.com/drive/folders/${SHARED_FOLDER}`), null)
    assert.equal(parseDriveFolderId(`https://drive.google.com/drive/folders/${SHARED_FOLDER}`), SHARED_FOLDER)
  })

  it("refuses anything that is not an approved host", () => {
    for (const input of [
      "https://evil.example.com/file/d/1Zbxj0vvtW85HZyNl5Dwu5RAW7yr61Tne/view",
      "http://drive.google.com/file/d/1Zbxj0vvtW85HZyNl5Dwu5RAW7yr61Tne/view",
      "javascript:alert(1)",
      "//drive.google.com/file/d/1Zbxj0vvtW85HZyNl5Dwu5RAW7yr61Tne/view",
      "",
      "not a url",
      "https://drive.google.com/file/d/short/view",
    ]) {
      assert.equal(parseDriveFileId(input), null, `accepted ${input}`)
      assert.equal(parseDriveFolderId(input), null, `accepted ${input} as a folder`)
    }
  })

  it("builds every address against an approved host", () => {
    for (const url of [
      driveFileDownloadUrl(WINDOWS_FILE),
      driveFileViewUrl(WINDOWS_FILE),
      driveFilePreviewUrl(WINDOWS_FILE),
      driveFolderUrl(SHARED_FOLDER),
    ]) {
      assert.ok(isApprovedDownloadUrl(url), `${url} is not approved`)
    }
    assert.equal(isApprovedDownloadUrl("https://evil.example.com/x"), false)
    assert.equal(isApprovedDownloadUrl("http://drive.google.com/x"), false)
  })

  /**
   * A regression guard with a reason.
   *
   * `drive.google.com/uc?export=download` redirects to a page headed "Google
   * Drive can't scan this file for viruses" for anything large enough to
   * matter here, which reads as a warning about the company's own software.
   * The download address must go straight to the host that serves the bytes,
   * carrying the acknowledgement that page exists to collect.
   */
  it("links straight to the bytes, never to Google's scan notice", () => {
    const url = new URL(driveFileDownloadUrl(WINDOWS_FILE))
    assert.equal(url.hostname, "drive.usercontent.google.com")
    assert.equal(url.pathname, "/download")
    assert.equal(url.searchParams.get("id"), WINDOWS_FILE)
    assert.equal(url.searchParams.get("export"), "download")
    assert.equal(url.searchParams.get("confirm"), "t", "without this the visitor lands on the scan warning")
  })

  it("rejects a bad link at the schema, with a reason that names the mistake", () => {
    const folderInFileField = softwarePackageInputSchema.safeParse({
      ...pkg(),
      driveFileId: `https://drive.google.com/drive/folders/${SHARED_FOLDER}`,
    })
    assert.equal(folderInFileField.success, false)
    assert.match(folderInFileField.error!.issues[0]!.message, /shared folder, not an individual file/)
  })
})

describe("download formatting", () => {
  it("reports sizes in the binary units Drive itself shows", () => {
    // Exactly what Google Drive's own listing shows for these two files.
    assert.equal(formatFileSize(586_596_001), "559.4 MB")
    assert.equal(formatFileSize(658_668_199), "628.2 MB")
    assert.equal(formatFileSize(5 * 1024 * 1024), "5.00 MB", "small figures keep two decimals")
    assert.equal(formatFileSize(0), "", "an unstated size prints nothing rather than 0 B")
    assert.equal(formatFileSize(512), "512 B")
  })

  it("reads an extension and a platform without guessing", () => {
    assert.equal(fileExtension("For Windows.ZIP"), "ZIP")
    assert.equal(fileExtension("For Mac.rar"), "RAR")
    assert.equal(fileExtension("no-extension"), "")
    assert.equal(detectPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64)"), "windows")
    assert.equal(detectPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"), "macos")
    assert.equal(detectPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)"), null)
    assert.equal(isHandheld("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)"), true)
    assert.equal(isHandheld("Mozilla/5.0 (Windows NT 10.0; Win64; x64)"), false)
  })
})

// ── Packages ────────────────────────────────────────────────────────────────

describe("software packages", () => {
  it("keeps drafts private, enforces what a card needs, then publishes", async () => {
    const admin = await createAdmin({ permissions: ["downloads.view", "downloads.create", "downloads.edit", "downloads.publish"] })
    const draft = pkg({ summary: "", fileFormat: "", fileName: "", fileSizeBytes: 0, driveFileId: "" })
    const id = await createSoftwarePackage(admin, draft)

    const published = await readPublishedPackages({ entitled: false })
    assert.equal(published.some((item) => item.slug === draft.slug), false, "a draft is not on the public page")

    await rejectsWith(publishSoftwarePackage(admin, id), "invalid", /required fields/)

    await updateSoftwarePackage(admin, id, pkg({ slug: draft.slug }))
    await publishSoftwarePackage(admin, id)

    const live = await readPublishedPackageBySlug(draft.slug, { entitled: false })
    assert.equal(live?.name, "For Windows")
    assert.equal(live?.id, id, "the snapshot carries its id")
    assert.equal(live?.fileSizeBytes, 586_596_001)
    assert.equal(live?.downloadUrl, driveFileDownloadUrl(WINDOWS_FILE), "URLs are built, not stored")
    assert.equal(live?.folderUrl, driveFolderUrl(SHARED_FOLDER))
  })

  it("stores an identifier, never the pasted URL", async () => {
    const admin = await createAdmin("super")
    const id = await createSoftwarePackage(
      admin,
      pkg({ driveFileId: `https://drive.google.com/file/d/${WINDOWS_FILE}/view?usp=drivesdk` } as Partial<SoftwarePackageData>)
    )
    const [row] = await getDb().select().from(softwarePackages).where(eq(softwarePackages.id, id))
    assert.equal(row.driveFileId, WINDOWS_FILE, "only the id is kept")
  })

  it("records a release only when what is on offer actually changed", async () => {
    const admin = await createAdmin("super")
    const draft = pkg({ version: "1.0" })
    const id = await createSoftwarePackage(admin, draft)
    await publishSoftwarePackage(admin, id)
    assert.equal((await listPackageReleases(id)).length, 1)

    // Rewording the description ships nothing new.
    await updateSoftwarePackage(admin, id, { ...draft, summary: "Reworded, same build." })
    await publishSoftwarePackage(admin, id)
    assert.equal((await listPackageReleases(id)).length, 1, "a republish of the same build adds no release")

    await updateSoftwarePackage(admin, id, { ...draft, version: "1.1", fileSizeBytes: 600_000_000 })
    await publishSoftwarePackage(admin, id)
    const releases = await listPackageReleases(id)
    assert.equal(releases.length, 2)
    assert.equal(releases[0]!.version, "1.1")
    assert.equal(releases[0]!.supersededAt, null, "the newest release is current")
    assert.ok(releases[1]!.supersededAt, "the previous one is stamped rather than overwritten")
  })

  it("redirects an old slug and withdraws on unpublish, archive and delete", async () => {
    const admin = await createAdmin("super")
    const first = pkg()
    const id = await createSoftwarePackage(admin, first)
    await publishSoftwarePackage(admin, id)

    const moved = `${first.slug}-v2`
    await updateSoftwarePackage(admin, id, { ...first, slug: moved })
    await publishSoftwarePackage(admin, id)
    assert.equal(await findPackageRedirect(first.slug), moved)

    await unpublishSoftwarePackage(admin, id)
    assert.equal(await readPublishedPackageBySlug(moved, { entitled: false }), null)

    await publishSoftwarePackage(admin, id)
    await archiveSoftwarePackage(admin, id)
    assert.equal(await readPublishedPackageBySlug(moved, { entitled: false }), null, "an archived build is off the page")

    await deleteSoftwarePackage(admin, id)
    const [row] = await getDb().select().from(softwarePackages).where(eq(softwarePackages.id, id))
    assert.ok(row.deletedAt, "deletion is soft, so the release history survives")
    assert.ok((await getDb().select().from(softwareReleases).where(eq(softwareReleases.packageId, id))).length > 0)
  })

  it("withholds a scheduled package until its moment", async () => {
    const admin = await createAdmin("super")
    const later = new Date(Date.now() + 60 * 60 * 1000).toISOString()
    const draft = pkg({ publishFrom: later })
    const id = await createSoftwarePackage(admin, draft)
    await publishSoftwarePackage(admin, id)

    assert.equal(await readPublishedPackageBySlug(draft.slug, { entitled: false }), null, "not yet")
    assert.equal(await readPackageForResolution(draft.slug), null, "and the resolver will not hand out its link either")

    await getDb()
      .update(softwarePackages)
      .set({ publishFrom: new Date(Date.now() - 1000) })
      .where(eq(softwarePackages.id, id))
    assert.ok(await readPublishedPackageBySlug(draft.slug, { entitled: false }), "and now it is live")
  })

  it("never puts a restricted package's address in a public read", async () => {
    const admin = await createAdmin("super")
    const draft = pkg({ visibility: "customers" })
    const id = await createSoftwarePackage(admin, draft)
    await publishSoftwarePackage(admin, id)

    const anonymous = await readPublishedPackageBySlug(draft.slug, { entitled: false })
    assert.ok(anonymous, "the card is still listed, so a visitor can see it exists")
    assert.equal(anonymous!.downloadUrl, "", "but not its download address")
    assert.equal(anonymous!.viewUrl, "")
    assert.equal(anonymous!.folderUrl, "")

    const entitled = await readPublishedPackageBySlug(draft.slug, { entitled: true })
    assert.equal(entitled!.downloadUrl, driveFileDownloadUrl(WINDOWS_FILE))

    // The resolver sees the unredacted row, so it can make the decision.
    const resolution = await readPackageForResolution(draft.slug)
    assert.equal(resolution?.visibility, "customers")
    assert.equal(resolution?.package.downloadUrl, driveFileDownloadUrl(WINDOWS_FILE))
  })

  it("keeps an internal package off the public site entirely", async () => {
    const admin = await createAdmin("super")
    const draft = pkg({ visibility: "internal" })
    const id = await createSoftwarePackage(admin, draft)
    await publishSoftwarePackage(admin, id)

    assert.equal(await readPublishedPackageBySlug(draft.slug, { entitled: true }), null)
    assert.equal((await readPublishedPackages({ entitled: true })).some((item) => item.slug === draft.slug), false)
    assert.equal(await readPackageForResolution(draft.slug), null, "and the resolver refuses it too")
  })

  it("refuses a package to an administrator without the permission", async () => {
    const reader = await createAdmin({ permissions: ["downloads.view"] })
    const { adminAction } = await import("@/lib/server/auth/guards")
    const result = await adminAction(
      { permission: "downloads.create", schema: softwarePackageInputSchema, input: pkg() },
      async () => ({ ok: true as const })
    )
    assert.equal(result.ok, false)
    void reader
  })
})

// ── Seeded catalogue ────────────────────────────────────────────────────────

describe("the supplied packages", () => {
  it("seeds both builds with the metadata Drive reports, and is idempotent", async () => {
    const db = getDb()
    // The seed deliberately fills only an empty table, so that it can never
    // resurrect a package an administrator has removed. Earlier tests in this
    // file have left rows behind.
    await db.delete(softwareReleases)
    await db.delete(softwarePackages)
    const first = await ensureDownloadPackageRows(db, "00000000-0000-0000-0000-000000000000")
    assert.equal(first, 2)
    const second = await ensureDownloadPackageRows(db, "00000000-0000-0000-0000-000000000000")
    assert.equal(second, 0, "running the seed twice adds nothing")

    const published = await readPublishedPackages({ entitled: false })
    const windows = published.find((item) => item.slug === "for-windows")
    const mac = published.find((item) => item.slug === "for-mac")

    assert.equal(windows?.fileName, "For Windows.ZIP")
    assert.equal(windows?.fileSizeBytes, 586_596_001)
    assert.equal(windows?.fileFormat, "ZIP")
    assert.equal(windows?.platform, "windows")
    assert.equal(mac?.fileName, "For Mac.rar")
    assert.equal(mac?.fileSizeBytes, 658_668_199)
    assert.equal(mac?.platform, "macos")

    // Nothing was invented to fill a field.
    for (const item of [windows, mac]) {
      assert.equal(item?.version, "", "no version is claimed, because the business has not published one")
      assert.equal(item?.releaseDate, null, "no release date is claimed")
      assert.deepEqual(item?.systemRequirements, [], "no requirements are guessed at")
    }

    assert.ok((await db.select().from(downloadCategories)).length >= 8, "the shelves come with the migration")
  })
})

// ── Documents ───────────────────────────────────────────────────────────────

describe("installation guides", () => {
  it("will not publish a guide nobody has confirmed they read", async () => {
    const admin = await createAdmin("super")
    const draft = guide({ securityReviewed: false })
    const id = await createInstallationDocument(admin, draft)
    await rejectsWith(publishInstallationDocument(admin, id), "invalid", /not been confirmed as free of customer-specific access details/)

    await updateInstallationDocument(admin, id, { ...draft, securityReviewed: true })
    await publishInstallationDocument(admin, id)

    const found = await getInstallationDocument(id)
    assert.ok(found?.row.securityReviewedAt, "the confirmation is stamped with a time")
    assert.equal(found?.row.securityReviewedById, admin.user.id, "and with a person")
  })

  it("withdraws the confirmation when it is unticked", async () => {
    const admin = await createAdmin("super")
    const draft = guide()
    const id = await createInstallationDocument(admin, draft)
    assert.ok((await getInstallationDocument(id))?.row.securityReviewedAt)

    await updateInstallationDocument(admin, id, { ...draft, securityReviewed: false })
    assert.equal((await getInstallationDocument(id))?.row.securityReviewedAt, null)
  })

  it("refuses to restrict a guide that Drive serves to anyone with the link", async () => {
    const { installationDocumentRequiredErrors } = await import("@/lib/admin/validation/downloads")

    const customersOnDrive = installationDocumentRequiredErrors(guide({ visibility: "customers" }))
    assert.ok(customersOnDrive.source, "a Drive-hosted guide cannot claim to be customers-only")
    assert.match(customersOnDrive.source![0]!, /Upload the PDF here instead/)

    // Internal is a different case: it is never served outside the panel, so
    // where the bytes sit changes nothing.
    assert.equal(installationDocumentRequiredErrors(guide({ visibility: "internal", securityReviewed: false })).source, undefined)
    assert.equal(installationDocumentRequiredErrors(guide()).source, undefined, "public on Drive is exactly what Drive is for")
  })

  it("will not publish an uploaded guide with no file", async () => {
    const admin = await createAdmin("super")
    const id = await createInstallationDocument(admin, guide({ source: "upload", driveFileId: "", visibility: "internal", securityReviewed: false }))
    await rejectsWith(publishInstallationDocument(admin, id), "invalid", /Upload the PDF/)
  })

  it("keeps an internal guide off the public page and strips a restricted Drive link", async () => {
    const admin = await createAdmin("super")

    const internalId = await createInstallationDocument(admin, guide({ visibility: "internal", securityReviewed: false }))
    await publishInstallationDocument(admin, internalId)
    const everything = await readPublishedDocuments({ entitled: true })
    assert.equal(everything.some((item) => item.id === internalId), false, "internal never leaves the panel")

    // A customers-only *uploaded* guide keeps its guarded path, because that
    // path is a door rather than a key.
    const restricted = await createInstallationDocument(admin, guide({ source: "upload", driveFileId: "", visibility: "customers" }))
    await getDb()
      .update(installationDocuments)
      .set({ storageKey: "documents/2026/12/00000000-0000-0000-0000-000000000001.pdf", fileName: "guide.pdf", fileSizeBytes: 1024 })
      .where(eq(installationDocuments.id, restricted))
    await publishInstallationDocument(admin, restricted)

    const anonymous = (await readPublishedDocuments({ entitled: false })).find((item) => item.id === restricted)
    assert.ok(anonymous?.filePath, "the guarded path is published; the route decides who gets the bytes")
    assert.equal(anonymous?.viewUrl, "", "no external address is published for it")
  })

  it("serves the live row, so unpublishing takes effect at once", async () => {
    const admin = await createAdmin("super")
    const id = await createInstallationDocument(admin, guide({ source: "upload", driveFileId: "", visibility: "public" }))
    await getDb()
      .update(installationDocuments)
      .set({ storageKey: "documents/2026/12/00000000-0000-0000-0000-000000000002.pdf", fileName: "guide.pdf" })
      .where(eq(installationDocuments.id, id))
    await publishInstallationDocument(admin, id)

    const live = await readDocumentForDelivery(id)
    assert.equal(live?.published, true)
    assert.equal(live?.visibility, "public")

    const { unpublishInstallationDocument } = await import("@/lib/server/services/installation-document-service")
    await unpublishInstallationDocument(admin, id)
    assert.equal((await readDocumentForDelivery(id))?.published, false)
  })
})

// ── The PDF gate ────────────────────────────────────────────────────────────

describe("uploaded PDFs", () => {
  it("reads a real page count and refuses anything that is not a PDF", async () => {
    const validated = await validateDocumentUpload(samplePdf(), "application/pdf")
    assert.equal(validated.pageCount, 1)
    assert.equal(validated.mimeType, "application/pdf")

    await assert.rejects(
      () => validateDocumentUpload(Buffer.from("GIF89a this is not a pdf"), "application/pdf"),
      /Only PDF documents are accepted/
    )
    await assert.rejects(() => validateDocumentUpload(Buffer.alloc(0), "application/pdf"), /empty/)
    await assert.rejects(() => validateDocumentUpload(samplePdf(), "image/png"), /do not match its type/)
  })

  it("reports the active constructs in a file rather than silently allowing them", async () => {
    const withScript = Buffer.concat([samplePdf(), Buffer.from("\n% /JavaScript /OpenAction\n", "latin1")])
    const validated = await validateDocumentUpload(withScript, "application/pdf")
    assert.ok(validated.advisories.includes("embedded JavaScript"))
    assert.ok(validated.advisories.includes("an action that runs when the file is opened"))
  })

  it("refuses a truncated file instead of publishing a broken link", async () => {
    await assert.rejects(() => validateDocumentUpload(samplePdf().subarray(0, 40), "application/pdf"), /could not be read|corrupt/i)
  })
})
