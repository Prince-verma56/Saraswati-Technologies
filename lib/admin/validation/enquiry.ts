import { z } from "zod"

export const ENQUIRY_STATUSES = ["new", "in_progress", "closed"] as const
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number]
export const ENQUIRY_STATUS_LABELS: Record<EnquiryStatus, string> = { new: "New", in_progress: "In progress", closed: "Closed" }

/** Public contact form. Validated in the browser for feedback and on the server for real. */
export const publicEnquirySchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your name.").max(120, "Name is too long."),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email("Please enter a valid e-mail address.")),
  phone: z
    .string()
    .trim()
    .max(30)
    .refine((value) => value === "" || /^\+?[\d\s()-]{7,}$/.test(value), "Please enter a valid phone number."),
  company: z.string().trim().max(160),
  interest: z.string().trim().max(200),
  message: z.string().trim().min(10, "Please describe your requirements (at least 10 characters).").max(5000, "Please keep the message under 5,000 characters."),
  sourcePage: z
    .string()
    .max(200)
    .refine((value) => value === "" || (value.startsWith("/") && !value.startsWith("//")), "Invalid source page."),
  /** Honeypot: hidden from people; bots tend to fill it. */
  website: z.string().max(200).optional(),
})
export type PublicEnquiryInput = z.input<typeof publicEnquirySchema>

/* ── SAP environment request (the /checkout flow) ──────────────────────────
 *
 * The requisition form is a quotation request, not a purchase: it captures who
 * is asking and what they need, and the team replies with options and a price.
 * It is stored as an enquiry with `source_form = 'requisition'`, so it lands in
 * the same inbox the team already works from rather than in a parallel system.
 *
 * The option values below are the ones the form has always submitted, kept
 * verbatim so the commercial meaning does not shift with the new wording.
 */

/** Named SAP user accounts, not simultaneous sessions. Ranges do not overlap. */
export const USER_COUNT_OPTIONS = ["1-5 Users", "6-10 Users", "11-25 Users", "26+ Users"] as const
export type UserCountOption = (typeof USER_COUNT_OPTIONS)[number]

export const HOSTING_REGION_OPTIONS = [
  "India (Mumbai / Pune)",
  "Asia-Pacific (Singapore)",
  "Europe (Frankfurt / London)",
] as const
export type HostingRegionOption = (typeof HOSTING_REGION_OPTIONS)[number]

/** Stored values are unchanged; only the labels shown to customers are simpler. */
export const USE_CASE_OPTIONS = [
  "Development & Sandbox Testing",
  "Client Demonstration & Practice",
  "High-Availability Production Workload",
] as const
export type UseCaseOption = (typeof USE_CASE_OPTIONS)[number]

export const USE_CASE_LABELS: Record<UseCaseOption, { title: string; description: string }> = {
  "Development & Sandbox Testing": {
    title: "Development & Testing",
    description: "For development, technical work and testing.",
  },
  "Client Demonstration & Practice": {
    title: "Training & Demonstrations",
    description: "For learning, practice and client demonstrations.",
  },
  "High-Availability Production Workload": {
    title: "Live Business Operations",
    description: "For actual business operations and production workloads.",
  },
}

export const requisitionLineSchema = z.object({
  productSlug: z.string().trim().max(160),
  productTitle: z.string().trim().max(200),
  variantLabel: z.string().trim().max(80).optional(),
  quantity: z.number().int().min(1).max(10),
})

export const requisitionSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your name.").max(120, "Name is too long."),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email("Please enter a valid e-mail address.")),
  phone: z
    .string()
    .trim()
    .min(7, "Please enter your phone number.")
    .max(30)
    .refine((value) => /^\+?[\d\s()-]{7,}$/.test(value), "Please enter a valid phone number."),
  company: z.string().trim().max(160),
  gstin: z.string().trim().toUpperCase().max(15),

  // Location. Both required, and both re-checked against the dataset on the
  // server — a browser can send anything.
  countryCode: z.string().trim().toUpperCase().length(2, "Please choose your country."),
  country: z.string().trim().min(1, "Please choose your country.").max(80),
  stateCode: z.string().trim().toUpperCase().max(6),
  state: z.string().trim().min(1, "Please enter your state, province or region.").max(120),

  userCount: z.enum(USER_COUNT_OPTIONS),
  hostingRegion: z.enum(HOSTING_REGION_OPTIONS),
  useCase: z.enum(USE_CASE_OPTIONS),

  lines: z.array(requisitionLineSchema).min(1, "Add at least one system to your request.").max(50),
  /** Honeypot: hidden from people; bots tend to fill it. */
  website: z.string().max(200).optional(),
})

export type RequisitionInput = z.input<typeof requisitionSchema>

export const requisitionReference = (serial: number) => `ST-REQ-${String(serial).padStart(6, "0")}`

export const enquiryStatusSchema = z.object({ id: z.uuid(), status: z.enum(ENQUIRY_STATUSES) })
export const enquiryNoteSchema = z.object({ id: z.uuid(), body: z.string().trim().min(1, "Write a note.").max(2000, "Keep notes under 2,000 characters.") })

export const enquiryFiltersSchema = z.object({
  q: z.string().trim().max(120).optional().catch(undefined),
  status: z.enum(ENQUIRY_STATUSES).optional().catch(undefined),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  sort: z.enum(["newest", "oldest", "name"]).catch("newest"),
})
export type EnquiryFilters = z.output<typeof enquiryFiltersSchema>

export const enquiryReference = (serial: number) => `ENQ-${String(serial).padStart(6, "0")}`
