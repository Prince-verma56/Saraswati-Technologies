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

/* ---------------------------------------------------------------------------
 * Orders and payments
 * ------------------------------------------------------------------------ */

/**
 * Whether real money was involved. Set by the server from configuration, never
 * by a request, and carried on the order, the payment and the invoice's kind so
 * a rehearsal can never be mistaken for a sale.
 */
export const orderMode = pgEnum("order_mode", ["demo", "live"])

/**
 * The order lifecycle. Transitions are enforced in the service: an order only
 * becomes `paid` from a verified payment, and `cancelled`/`refunded` are
 * terminal.
 */
export const orderStatus = pgEnum("order_status", [
  "draft",
  "pending_payment",
  "payment_processing",
  "paid",
  /**
   * Confirmed without a payment, because none was due.
   *
   * Deliberately not `paid`: a zero-value order is complete and real, but no
   * money was received, and a report that counted it as revenue would be
   * wrong. Kept distinct so the difference survives into every query, export
   * and document.
   */
  "confirmed",
  "processing",
  "provisioning",
  "completed",
  "failed",
  "cancelled",
  "refunded",
])

/** Mirrors the provider's own vocabulary, plus our pre-provider state. */
export const paymentStatus = pgEnum("payment_status", [
  "created",
  /** Nothing was due, so no provider was involved and none ever will be. */
  "not_required",
  "authorized",
  "captured",
  "failed",
  "cancelled",
  "refunded",
  "simulated",
])

export const emailStatus = pgEnum("email_status", ["queued", "sent", "failed", "skipped"])

/* ---------------------------------------------------------------------------
 * Software & downloads
 * ------------------------------------------------------------------------ */

/** Which operating system a package or guide is for. */
export const downloadPlatform = pgEnum("download_platform", ["windows", "macos", "linux", "cross_platform"])

/**
 * Who may obtain a resource.
 *
 * `public` is readable by anyone. `customers` requires a signed-in account
 * with a verified e-mail. `internal` never leaves the admin panel. Enforced on
 * the server for every read and every link resolution, never in the browser.
 */
export const resourceVisibility = pgEnum("resource_visibility", ["public", "customers", "internal"])

/** Where a document's bytes live: our own storage, or an approved Drive file. */
export const documentSource = pgEnum("document_source", ["upload", "drive"])
