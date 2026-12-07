/** PostgreSQL enum types. */
import { pgEnum } from "drizzle-orm/pg-core"

export const adminUserStatus = pgEnum("admin_user_status", ["invited", "active", "suspended"])
export const adminTokenPurpose = pgEnum("admin_token_purpose", ["invite", "password_reset"])
export const contentStatus = pgEnum("content_status", ["draft", "published", "archived"])
export const pageStatus = pgEnum("page_status", ["draft", "published", "unpublished"])
export const jobStatus = pgEnum("job_status", ["draft", "published", "closed", "archived"])
export const enquiryStatus = pgEnum("enquiry_status", ["new", "in_progress", "closed"])
export const mediaProvider = pgEnum("media_provider", ["static", "local", "s3"])
export const mediaCategory = pgEnum("media_category", [
  "hero",
  "company",
  "products",
  "services",
  "case_studies",
  "banners",
  "general",
])

/* ---------------------------------------------------------------------------
 * Commerce
 *
 * Products reuse `content_status` (draft | published | archived) rather than
 * introducing a parallel vocabulary: the editorial entities already mean
 * exactly the same three things by it.
 * ------------------------------------------------------------------------ */

/** What is being sold. Drives which editor sections are relevant. */
export const productType = pgEnum("product_type", ["digital", "physical", "service"])

/** Whether the business can take an order today, or has to scope it first. */
export const fulfilmentStatus = pgEnum("fulfilment_status", [
  "available",
  "request_pricing",
  "consultation_required",
  "unavailable",
])

/** Optional card flash. `none` is the default so nothing is badged by accident. */
export const productBadge = pgEnum("product_badge", ["none", "new", "popular", "best_seller"])
