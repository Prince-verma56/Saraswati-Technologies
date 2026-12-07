-- Country and region on an enquiry.
--
-- Added with '' defaults rather than NOT NULL + backfill: an enquiry submitted
-- before the form asked for a location genuinely has none, and inventing one
-- would make a historical record say something the customer never did.
-- The requisition form requires both; the contact form does not.
ALTER TABLE "enquiries" ADD COLUMN "country" varchar(80) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "country_code" varchar(2) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "state" varchar(120) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "state_code" varchar(6) DEFAULT '' NOT NULL;
