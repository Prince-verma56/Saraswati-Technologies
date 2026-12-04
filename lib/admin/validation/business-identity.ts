import { z } from "zod"

/**
 * Statutory registration identifiers and the internal review state around them.
 *
 * These are published business identifiers, but the site must never imply that
 * a number is government-verified simply because it is stored here. Nothing is
 * shown publicly until an administrator records an internal check AND switches
 * that identifier's public visibility on — see `publicBusinessIdentity`.
 */
export const VERIFICATION_STATUSES = ["unverified", "verified_internally", "needs_review"] as const
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number]

export const VERIFICATION_STATUS_LABELS: Record<VerificationStatus, string> = {
  unverified: "Unverified",
  verified_internally: "Verified internally",
  needs_review: "Needs review",
}

export const VERIFICATION_STATUS_HELP: Record<VerificationStatus, string> = {
  unverified: "No one has checked these against the registration documents yet. Nothing is published.",
  verified_internally:
    "Someone at Saraswati Technologies has compared these with the registration certificates. This is an internal check, not confirmation by any government portal.",
  needs_review: "Something looks wrong or out of date. Nothing is published until it is resolved.",
}

/** 15 characters: 2-digit state code, 10-character PAN, entity digit, 'Z', checksum. */
const gstinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .max(15)
  .refine(
    (value) => value === "" || /^\d{2}[A-Z]{5}\d{4}[A-Z]\d[A-Z][A-Z\d]$/.test(value),
    "A GSTIN is 15 characters, e.g. 08BPSPK5020C1Z1."
  )

/** Udyam registration number, e.g. UDYAM-RJ-15-0023962. */
const udyamSchema = z
  .string()
  .trim()
  .toUpperCase()
  .max(30)
  .refine((value) => value === "" || /^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/.test(value), "Use the full number, e.g. UDYAM-RJ-15-0023962.")

const httpsUrl = z
  .string()
  .trim()
  .max(300)
  .refine((value) => {
    if (value === "") return true
    try {
      return new URL(value).protocol === "https:"
    } catch {
      return false
    }
  }, "Use a full https:// address.")

export const businessIdentitySchema = z
  .object({
    gstin: gstinSchema,
    udyamNumber: udyamSchema,
    /** Show the GSTIN publicly. Only takes effect once the record is verified internally. */
    gstinPublic: z.boolean(),
    udyamPublic: z.boolean(),
    verificationStatus: z.enum(VERIFICATION_STATUSES),
    /** Internal only — never served to the public site. */
    verificationNote: z.string().trim().max(500),
    lastVerifiedAt: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.")
      .or(z.literal(""))
      .nullable(),
    /** The company's profile on sap.com, linked from the About page. */
    sapPartnerProfileUrl: httpsUrl,
  })
  .superRefine((data, ctx) => {
    if (data.verificationStatus === "verified_internally" && !data.lastVerifiedAt) {
      ctx.addIssue({ code: "custom", path: ["lastVerifiedAt"], message: "Record the date the documents were checked." })
    }
    if (data.gstinPublic && data.gstin === "") {
      ctx.addIssue({ code: "custom", path: ["gstin"], message: "Enter the GSTIN before making it public." })
    }
    if (data.udyamPublic && data.udyamNumber === "") {
      ctx.addIssue({ code: "custom", path: ["udyamNumber"], message: "Enter the Udyam number before making it public." })
    }
  })

export type BusinessIdentity = z.infer<typeof businessIdentitySchema>

/**
 * Supplied by the business owner on 2026-12-04 and stored unverified: nothing
 * here reaches the public site until an administrator records an internal check
 * against the registration certificates and turns the visibility switches on.
 */
export const DEFAULT_BUSINESS_IDENTITY: BusinessIdentity = {
  gstin: "08BPSPK5020C1Z1",
  udyamNumber: "UDYAM-RJ-15-0023962",
  gstinPublic: false,
  udyamPublic: false,
  verificationStatus: "unverified",
  verificationNote: "",
  lastVerifiedAt: null,
  sapPartnerProfileUrl: "https://www.sap.com/partners/profile/saraswati-technologies",
}

/** What the public site is allowed to see. Internal notes never cross this line. */
export interface PublicBusinessIdentity {
  gstin: string | null
  udyamNumber: string | null
  sapPartnerProfileUrl: string | null
  /** True when at least one identifier is approved for publication. */
  hasPublishedIdentifiers: boolean
}

export function publicBusinessIdentity(identity: BusinessIdentity): PublicBusinessIdentity {
  const approved = identity.verificationStatus === "verified_internally"
  const gstin = approved && identity.gstinPublic && identity.gstin !== "" ? identity.gstin : null
  const udyamNumber = approved && identity.udyamPublic && identity.udyamNumber !== "" ? identity.udyamNumber : null
  return {
    gstin,
    udyamNumber,
    sapPartnerProfileUrl: identity.sapPartnerProfileUrl || null,
    hasPublishedIdentifiers: gstin !== null || udyamNumber !== null,
  }
}
