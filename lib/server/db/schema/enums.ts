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
