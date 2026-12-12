import { z } from "zod"
import { DOWNLOAD_PLATFORMS, RESOURCE_VISIBILITIES } from "@/lib/downloads/format"
import { parseDriveFileId, parseDriveFolderId } from "@/lib/downloads/drive"
import { slugSchema } from "./editorial"

/**
 * What an administrator may say about a downloadable resource.
 *
 * ## Links are parsed, not trusted
 *
 * The two link fields accept what Drive puts on the clipboard and transform it
 * into an identifier. A folder URL in the file field is rejected with the
 * reason, because pasting the folder link into both boxes is the obvious
 * mistake and "invalid link" would not tell anybody why.
 *
 * ## Nothing here invents a fact
 *
 * Version, release date, page count and system requirements are all optional
 * and all default to empty. A card renders what it was given and omits the
 * rest; it never prints "Version 1.0" because a version was wanted.
 */

const trimmed = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`)

/** An individual Drive file link or id, stored as the id alone. */
const driveFileField = z
  .string()
  .trim()
  .max(500)
  .transform((value, ctx) => {
    if (value === "") return ""
    const id = parseDriveFileId(value)
    if (id) return id
    const folder = parseDriveFolderId(value)
    ctx.addIssue({
      code: "custom",
      message: folder
        ? "That is the shared folder, not an individual file. Open the file in Drive, choose Share, and copy its own link."
        : "Paste a Google Drive link for the individual file, e.g. https://drive.google.com/file/d/…/view",
    })
    return z.NEVER
  })

/** A shared-folder link or id, stored as the id alone. */
const driveFolderField = z
  .string()
  .trim()
  .max(500)
  .transform((value, ctx) => {
    if (value === "") return ""
    const id = parseDriveFolderId(value)
    if (id) return id
    ctx.addIssue({ code: "custom", message: "Paste a Google Drive folder link, e.g. https://drive.google.com/drive/folders/…" })
    return z.NEVER
  })

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.")
  .nullable()

/** A whole timestamp, for scheduled publication. Minute precision is plenty. */
const isoTimestamp = z
  .string()
  .trim()
  .refine((value) => value === "" || !Number.isNaN(Date.parse(value)), "Use a valid date and time.")
  .transform((value) => (value === "" ? null : new Date(value).toISOString()))
  .nullable()
  .default(null)

const requirementList = z
  .array(trimmed(200))
  .max(16, "Add at most 16 requirements.")
  .transform((items) => items.filter((item) => item !== ""))

// ── Software packages ───────────────────────────────────────────────────────

export const softwarePackageInputSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(2, "Enter a package name.").max(160),
  slug: slugSchema,
  summary: trimmed(400),
  description: trimmed(6000),
  platform: z.enum(DOWNLOAD_PLATFORMS),
  categoryId: z.uuid().nullable(),
  version: trimmed(60),
  fileFormat: trimmed(16).transform((value) => value.toUpperCase()),
  fileName: trimmed(200),
  /** Bytes. Zero means "not stated" and the card omits the size. */
  fileSizeBytes: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  releaseDate: isoDate,
  fileUpdatedAt: isoTimestamp,
  systemRequirements: requirementList,
  releaseNotes: trimmed(4000),
  installationNotes: trimmed(4000),
  driveFileId: driveFileField,
  driveFolderId: driveFolderField,
  iconImageId: z.uuid().nullable(),
  visibility: z.enum(RESOURCE_VISIBILITIES),
  publishFrom: isoTimestamp,
})
export type SoftwarePackageInput = z.input<typeof softwarePackageInputSchema>
export type SoftwarePackageData = z.output<typeof softwarePackageInputSchema>

/**
 * What must be true before a package is offered to anybody.
 *
 * The file identifier is the only one that is strictly non-negotiable — a
 * package without it is a download button that does nothing — but a size and
 * a format are what let somebody decide whether to start a 600 MB transfer,
 * so they are required too. A version is not: the business may not publish
 * one, and inventing a number to satisfy a form is worse than an empty field.
 */
export function softwarePackageRequiredErrors(data: SoftwarePackageData): Record<string, string[]> {
  const errors: Record<string, string[]> = {}
  if (!data.summary) errors.summary = ["Write a short description for the card before publishing."]
  if (!data.driveFileId) errors.driveFileId = ["Add the individual Google Drive file link before publishing."]
  if (!data.fileFormat) errors.fileFormat = ["State the file format (ZIP, RAR, EXE …) before publishing."]
  if (!data.fileName) errors.fileName = ["Enter the exact filename, so the confirmation dialog can show it."]
  if (data.fileSizeBytes <= 0) errors.fileSizeBytes = ["Enter the verified file size before publishing."]
  return errors
}

// ── Installation documents ──────────────────────────────────────────────────

export const DOCUMENT_SOURCES = ["upload", "drive"] as const

export const installationDocumentInputSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(2, "Enter a title.").max(180),
  slug: slugSchema,
  description: trimmed(4000),
  categoryId: z.uuid().nullable(),
  platforms: z.array(z.enum(DOWNLOAD_PLATFORMS)).max(4),
  source: z.enum(DOCUMENT_SOURCES),
  driveFileId: driveFileField,
  /** Guides this document explains the setup for. */
  packageIds: z.array(z.uuid()).max(20),
  pageCount: z.number().int().min(1).max(2000).nullable(),
  documentUpdatedAt: isoDate,
  visibility: z.enum(RESOURCE_VISIBILITIES),
  /**
   * The administrator's statement that they opened the whole document and it
   * holds no password, token, customer-specific connection detail or other
   * person's information. Required to publish at `public`.
   */
  securityReviewed: z.boolean(),
  securityReviewNote: trimmed(300),
  publishFrom: isoTimestamp,
})
export type InstallationDocumentInput = z.input<typeof installationDocumentInputSchema>
export type InstallationDocumentData = z.output<typeof installationDocumentInputSchema>

/**
 * Publish-time rules for a document.
 *
 * The file itself is checked by the service, which is the only thing that can
 * see whether an upload actually arrived; this covers what the form knows.
 *
 * The security confirmation is required for a public document and for one
 * offered to customers, because a guide written for one customer can name
 * another customer's host just as easily either way. It is not required for
 * an internal document, which never leaves the panel.
 */
export function installationDocumentRequiredErrors(data: InstallationDocumentData): Record<string, string[]> {
  const errors: Record<string, string[]> = {}
  if (!data.description) errors.description = ["Describe what the guide covers before publishing."]
  if (data.source === "drive" && !data.driveFileId) {
    errors.driveFileId = ["Add the Google Drive link for the PDF before publishing."]
  }
  /**
   * A Drive file shared with "anyone with the link" cannot be restricted by
   * this site, whatever the row says: the address *is* the access, and Drive
   * hands it to whoever has it. Offering a "customers only" badge over such a
   * file would be a claim we cannot keep, so a customer-restricted guide has
   * to be uploaded here, where the delivery route can check the session.
   *
   * `internal` is not caught by this: an internal guide is never served to
   * anybody outside the panel, so where its bytes sit changes nothing.
   */
  if (data.source === "drive" && data.visibility === "customers") {
    errors.source = [
      "A guide hosted on Google Drive can only be published publicly — Drive serves the link to anyone who has it. Upload the PDF here instead to restrict it to customers.",
    ]
  }
  if (data.visibility !== "internal" && !data.securityReviewed) {
    errors.securityReviewed = [
      "Confirm you have read the whole document and it contains no passwords, tokens or customer-specific connection details.",
    ]
  }
  return errors
}

// ── Action payloads ─────────────────────────────────────────────────────────

export const downloadIdSchema = z.object({ id: z.uuid() })
export const downloadReorderSchema = z.object({ ids: z.array(z.uuid()).min(1).max(500) })

/** Summary of a category, for the pickers and the public filters. */
export interface DownloadCategorySummary {
  id: string
  key: string
  label: string
  description: string
  kind: "software" | "document"
  position: number
}
