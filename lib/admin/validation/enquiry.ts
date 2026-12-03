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
