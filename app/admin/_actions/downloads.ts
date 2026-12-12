"use server"

import { z } from "zod"
import {
  downloadIdSchema,
  downloadReorderSchema,
  installationDocumentInputSchema,
  softwarePackageInputSchema,
} from "@/lib/admin/validation/downloads"
import { restoreRevisionSchema } from "@/lib/admin/validation/editorial"
import { adminAction, assertCan } from "@/lib/server/auth/guards"
import {
  archiveSoftwarePackage,
  createSoftwarePackage,
  deleteSoftwarePackage,
  publishSoftwarePackage,
  reorderSoftwarePackages,
  restoreSoftwarePackageRevision,
  unpublishSoftwarePackage,
  updateSoftwarePackage,
} from "@/lib/server/services/software-package-service"
import {
  createInstallationDocument,
  deleteInstallationDocument,
  publishInstallationDocument,
  reorderInstallationDocuments,
  unpublishInstallationDocument,
  updateInstallationDocument,
} from "@/lib/server/services/installation-document-service"

/**
 * Server Actions for the download centre.
 *
 * Every one re-checks the session and the permission on the server. The
 * document actions carry their own permission (`download_documents.*`), kept
 * separate from packages because deciding who may read a setup guide is a
 * different and more consequential judgement than editing a file size.
 */

// ── Software packages ───────────────────────────────────────────────────────

const savePackageSchema = z.object({
  id: z.uuid(),
  data: softwarePackageInputSchema,
  expectedUpdatedAt: z.string().optional(),
})

export async function createSoftwarePackageAction(input: unknown) {
  return adminAction<typeof softwarePackageInputSchema, { id: string }>(
    { permission: "downloads.create", schema: softwarePackageInputSchema, input },
    async ({ admin, data }) => {
      const id = await createSoftwarePackage(admin, data)
      return { ok: true, message: "Draft created.", data: { id } }
    }
  )
}

export async function updateSoftwarePackageAction(input: unknown) {
  return adminAction({ permission: "downloads.edit", schema: savePackageSchema, input }, async ({ admin, data }) => {
    await updateSoftwarePackage(admin, data.id, data.data, data.expectedUpdatedAt)
    return { ok: true, message: "Draft saved." }
  })
}

export async function publishSoftwarePackageAction(input: unknown) {
  const schema = z.object({ id: z.uuid(), data: softwarePackageInputSchema.optional(), expectedUpdatedAt: z.string().optional() })
  return adminAction({ permission: "downloads.publish", schema, input }, async ({ admin, data }) => {
    if (data.data) {
      assertCan(admin, "downloads.edit")
      await updateSoftwarePackage(admin, data.id, data.data, data.expectedUpdatedAt)
    }
    await publishSoftwarePackage(admin, data.id)
    return { ok: true, message: "Published — the package is live on /downloads." }
  })
}

export async function unpublishSoftwarePackageAction(input: unknown) {
  return adminAction({ permission: "downloads.publish", schema: downloadIdSchema, input }, async ({ admin, data }) => {
    await unpublishSoftwarePackage(admin, data.id)
    return { ok: true, message: "Unpublished — the download button is gone from the public page." }
  })
}

export async function archiveSoftwarePackageAction(input: unknown) {
  return adminAction({ permission: "downloads.publish", schema: downloadIdSchema, input }, async ({ admin, data }) => {
    await archiveSoftwarePackage(admin, data.id)
    return { ok: true, message: "Archived. The release history is kept." }
  })
}

export async function deleteSoftwarePackageAction(input: unknown) {
  return adminAction({ permission: "downloads.delete", schema: downloadIdSchema, input }, async ({ admin, data }) => {
    await deleteSoftwarePackage(admin, data.id)
    return { ok: true, message: "Package deleted." }
  })
}

export async function reorderSoftwarePackagesAction(input: unknown) {
  return adminAction({ permission: "downloads.publish", schema: downloadReorderSchema, input }, async ({ admin, data }) => {
    await reorderSoftwarePackages(admin, data.ids)
    return { ok: true, message: "Order saved." }
  })
}

export async function restoreSoftwarePackageRevisionAction(input: unknown) {
  return adminAction({ permission: "downloads.edit", schema: restoreRevisionSchema, input }, async ({ admin, data }) => {
    await restoreSoftwarePackageRevision(admin, data.id, data.revisionId)
    return { ok: true, message: "Revision restored into the draft." }
  })
}

// ── Installation documents ──────────────────────────────────────────────────

const saveDocumentSchema = z.object({
  id: z.uuid(),
  data: installationDocumentInputSchema,
  expectedUpdatedAt: z.string().optional(),
})

export async function createInstallationDocumentAction(input: unknown) {
  return adminAction<typeof installationDocumentInputSchema, { id: string }>(
    { permission: "download_documents.create", schema: installationDocumentInputSchema, input },
    async ({ admin, data }) => {
      const id = await createInstallationDocument(admin, data)
      return { ok: true, message: "Draft created. Upload or link the PDF next.", data: { id } }
    }
  )
}

export async function updateInstallationDocumentAction(input: unknown) {
  return adminAction({ permission: "download_documents.edit", schema: saveDocumentSchema, input }, async ({ admin, data }) => {
    await updateInstallationDocument(admin, data.id, data.data, data.expectedUpdatedAt)
    return { ok: true, message: "Draft saved." }
  })
}

export async function publishInstallationDocumentAction(input: unknown) {
  const schema = z.object({ id: z.uuid(), data: installationDocumentInputSchema.optional(), expectedUpdatedAt: z.string().optional() })
  return adminAction({ permission: "download_documents.publish", schema, input }, async ({ admin, data }) => {
    if (data.data) {
      assertCan(admin, "download_documents.edit")
      await updateInstallationDocument(admin, data.id, data.data, data.expectedUpdatedAt)
    }
    await publishInstallationDocument(admin, data.id)
    return { ok: true, message: "Published." }
  })
}

export async function unpublishInstallationDocumentAction(input: unknown) {
  return adminAction({ permission: "download_documents.publish", schema: downloadIdSchema, input }, async ({ admin, data }) => {
    await unpublishInstallationDocument(admin, data.id)
    return { ok: true, message: "Unpublished." }
  })
}

export async function deleteInstallationDocumentAction(input: unknown) {
  return adminAction({ permission: "download_documents.delete", schema: downloadIdSchema, input }, async ({ admin, data }) => {
    await deleteInstallationDocument(admin, data.id)
    return { ok: true, message: "Guide deleted." }
  })
}

export async function reorderInstallationDocumentsAction(input: unknown) {
  return adminAction({ permission: "download_documents.publish", schema: downloadReorderSchema, input }, async ({ admin, data }) => {
    await reorderInstallationDocuments(admin, data.ids)
    return { ok: true, message: "Order saved." }
  })
}
