import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { eq } from "drizzle-orm"
import {
  businessIdentitySchema,
  DEFAULT_BUSINESS_IDENTITY,
  publicBusinessIdentity,
  type BusinessIdentity,
} from "@/lib/admin/validation/business-identity"
import { getDb } from "@/lib/server/db/client"
import { auditLogs, siteSettings } from "@/lib/server/db/schema"
import { readBusinessIdentity, updateBusinessIdentity } from "@/lib/server/services/settings-service"
import { createAdmin } from "./helpers"

const identity = (overrides: Partial<BusinessIdentity> = {}): BusinessIdentity => ({
  ...DEFAULT_BUSINESS_IDENTITY,
  ...overrides,
})

describe("business identity: what may be published", () => {
  it("ships unverified, with nothing public", () => {
    assert.equal(DEFAULT_BUSINESS_IDENTITY.verificationStatus, "unverified")
    assert.equal(DEFAULT_BUSINESS_IDENTITY.gstinPublic, false)
    assert.equal(DEFAULT_BUSINESS_IDENTITY.udyamPublic, false)
    const live = publicBusinessIdentity(DEFAULT_BUSINESS_IDENTITY)
    assert.equal(live.hasPublishedIdentifiers, false)
    assert.equal(live.gstin, null)
    assert.equal(live.udyamNumber, null)
  })

  it("withholds the identifiers while unverified, even with both switches on", () => {
    const live = publicBusinessIdentity(identity({ gstinPublic: true, udyamPublic: true }))
    assert.equal(live.gstin, null)
    assert.equal(live.udyamNumber, null)
    assert.equal(live.hasPublishedIdentifiers, false)
  })

  it("withholds them again when the record is sent back for review", () => {
    const live = publicBusinessIdentity(
      identity({ verificationStatus: "needs_review", gstinPublic: true, udyamPublic: true, lastVerifiedAt: "2026-12-04" })
    )
    assert.equal(live.hasPublishedIdentifiers, false)
  })

  it("publishes only the identifier whose own switch is on, once verified internally", () => {
    const live = publicBusinessIdentity(
      identity({ verificationStatus: "verified_internally", lastVerifiedAt: "2026-12-04", gstinPublic: true, udyamPublic: false })
    )
    assert.equal(live.gstin, "08BPSPK5020C1Z1")
    assert.equal(live.udyamNumber, null)
    assert.equal(live.hasPublishedIdentifiers, true)
  })

  it("never exposes the internal review note", () => {
    const live = publicBusinessIdentity(
      identity({ verificationStatus: "verified_internally", lastVerifiedAt: "2026-12-04", gstinPublic: true, verificationNote: "checked against the certificate" })
    )
    assert.equal("verificationNote" in live, false)
    assert.equal(JSON.stringify(live).includes("certificate"), false)
  })

  it("always offers the SAP partner profile link, and states no tier", () => {
    const live = publicBusinessIdentity(DEFAULT_BUSINESS_IDENTITY)
    assert.equal(live.sapPartnerProfileUrl, "https://www.sap.com/partners/profile/saraswati-technologies")
    assert.equal(/silver|gold|platinum|tier/i.test(JSON.stringify(DEFAULT_BUSINESS_IDENTITY)), false)
  })
})

describe("business identity: validation", () => {
  it("accepts the supplied identifiers and rejects malformed ones", () => {
    assert.equal(businessIdentitySchema.safeParse(DEFAULT_BUSINESS_IDENTITY).success, true)
    assert.equal(businessIdentitySchema.safeParse(identity({ gstin: "08BPSPK5020C1Z" })).success, false)
    assert.equal(businessIdentitySchema.safeParse(identity({ udyamNumber: "UDYAM-RJ-15-23962" })).success, false)
  })

  it("refuses to mark a record verified without the date it was checked", () => {
    const result = businessIdentitySchema.safeParse(identity({ verificationStatus: "verified_internally", lastVerifiedAt: null }))
    assert.equal(result.success, false)
  })

  it("refuses to make an empty identifier public", () => {
    const result = businessIdentitySchema.safeParse(identity({ gstin: "", gstinPublic: true }))
    assert.equal(result.success, false)
  })
})

describe("business identity: storage and audit", () => {
  it("records who published an identifier, and what changed", async () => {
    const admin = await createAdmin("super")
    const db = getDb()
    await db.delete(siteSettings).where(eq(siteSettings.key, "business"))

    const before = await readBusinessIdentity()
    assert.equal(before.verificationStatus, "unverified")

    await updateBusinessIdentity(
      admin,
      identity({ verificationStatus: "verified_internally", lastVerifiedAt: "2026-12-04", gstinPublic: true, verificationNote: "internal only" }),
      before.version
    )

    const after = await readBusinessIdentity()
    assert.equal(after.verificationStatus, "verified_internally")
    assert.equal(publicBusinessIdentity(after).gstin, "08BPSPK5020C1Z1")

    const [entry] = await db.select().from(auditLogs).where(eq(auditLogs.entityId, "business")).orderBy(auditLogs.id)
    assert.equal(entry.action, "settings.business_updated")
    assert.equal((entry.metadata.previous as { verificationStatus: string }).verificationStatus, "unverified")
    assert.equal((entry.metadata.next as { gstinPublic: boolean }).gstinPublic, true)
    // The note's wording must not reach the trail.
    assert.equal(JSON.stringify(entry.metadata).includes("internal only"), false)

    await db.delete(siteSettings).where(eq(siteSettings.key, "business"))
  })
})
