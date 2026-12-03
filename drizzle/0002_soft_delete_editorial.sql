ALTER TABLE "case_studies" DROP CONSTRAINT "case_studies_slug_unique";--> statement-breakpoint
ALTER TABLE "job_listings" DROP CONSTRAINT "job_listings_slug_unique";--> statement-breakpoint
ALTER TABLE "services" DROP CONSTRAINT "services_slug_unique";--> statement-breakpoint
ALTER TABLE "case_studies" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "case_studies" ADD COLUMN "deleted_by_id" uuid;--> statement-breakpoint
ALTER TABLE "job_listings" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "job_listings" ADD COLUMN "deleted_by_id" uuid;--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "deleted_by_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "case_studies_slug_active_key" ON "case_studies" USING btree ("slug") WHERE "case_studies"."deleted_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "job_listings_slug_active_key" ON "job_listings" USING btree ("slug") WHERE "job_listings"."deleted_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "services_slug_active_key" ON "services" USING btree ("slug") WHERE "services"."deleted_at" IS NULL;