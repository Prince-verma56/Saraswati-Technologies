-- Software & downloads: packages, their version history, installation
-- documents and the categories both are filed under.
--
-- Written by hand rather than generated. `drizzle-kit generate` stamps a new
-- migration with the current clock, and this journal's entries are dated ahead
-- of real time, so a generated migration would sort before the last applied
-- one and be skipped in silence. See brain/infrastructure/MIGRATION-STRATEGY.md.
--
-- Additive only: three new enum types, five new tables, no change to anything
-- that exists.

DO $$ BEGIN
  CREATE TYPE "download_platform" AS ENUM ('windows', 'macos', 'linux', 'cross_platform');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "resource_visibility" AS ENUM ('public', 'customers', 'internal');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "document_source" AS ENUM ('upload', 'drive');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------------------------------------------------------------------------
-- Categories. A table rather than an enum, so a new shelf is a save and not a
-- deployment. The public page only shows one that currently holds something.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "download_categories" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "key" varchar(60) NOT NULL,
  "label" varchar(80) NOT NULL,
  "description" varchar(240) DEFAULT '' NOT NULL,
  "kind" varchar(16) DEFAULT 'software' NOT NULL,
  "position" integer DEFAULT 0 NOT NULL,
  "active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "download_categories_key_unique" UNIQUE("key")
);

CREATE INDEX IF NOT EXISTS "download_categories_position_idx" ON "download_categories" ("position");

-- The eight shelves named in the brief. Inserted here rather than seeded so a
-- fresh database and an existing one agree about their identifiers.
INSERT INTO "download_categories" ("key", "label", "description", "kind", "position") VALUES
  ('windows-software',    'Windows Software',       'Installation packages for Microsoft Windows.',                  'software', 0),
  ('macos-software',      'macOS Software',         'Installation packages for Apple macOS.',                        'software', 1),
  ('software-updates',    'Software Updates',       'Updates and patches for software already installed.',           'software', 2),
  ('installation-guides', 'Installation Guides',    'Step-by-step setup documentation.',                             'document', 3),
  ('remote-desktop',      'Remote Desktop Guides',  'Connecting to a hosted system over remote desktop.',            'document', 4),
  ('troubleshooting',     'Troubleshooting',        'Resolving problems with an installation or a connection.',      'document', 5),
  ('release-notes',       'Release Notes',          'What changed in each published version.',                       'document', 6),
  ('faqs',                'Frequently Asked Questions', 'Answers to the questions customers ask most often.',        'document', 7)
ON CONFLICT ("key") DO NOTHING;

-- ---------------------------------------------------------------------------
-- Software packages. Metadata and the identifier of a file on an approved
-- host — never the bytes, which stay with the host that is built to serve them.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "software_packages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" varchar(120) NOT NULL,
  "name" varchar(160) NOT NULL,
  "summary" varchar(400) DEFAULT '' NOT NULL,
  "description" text DEFAULT '' NOT NULL,
  "platform" "download_platform" NOT NULL,
  "category_id" uuid,
  "version" varchar(60) DEFAULT '' NOT NULL,
  "file_format" varchar(16) DEFAULT '' NOT NULL,
  "file_name" varchar(200) DEFAULT '' NOT NULL,
  "file_size_bytes" bigint DEFAULT 0 NOT NULL,
  "release_date" date,
  "file_updated_at" timestamp with time zone,
  "system_requirements" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "release_notes" text DEFAULT '' NOT NULL,
  "installation_notes" text DEFAULT '' NOT NULL,
  "drive_file_id" varchar(100) DEFAULT '' NOT NULL,
  "drive_folder_id" varchar(100) DEFAULT '' NOT NULL,
  "icon_image_id" uuid,
  "visibility" "resource_visibility" DEFAULT 'public' NOT NULL,
  "is_latest" boolean DEFAULT true NOT NULL,
  "status" "content_status" DEFAULT 'draft' NOT NULL,
  "position" integer DEFAULT 0 NOT NULL,
  "published_slug" varchar(120),
  "published_data" jsonb,
  "published_at" timestamp with time zone,
  "publish_from" timestamp with time zone,
  "created_by_id" uuid,
  "updated_by_id" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "deleted_at" timestamp with time zone,
  "deleted_by_id" uuid,
  CONSTRAINT "software_packages_published_slug_unique" UNIQUE("published_slug")
);

DO $$ BEGIN
  ALTER TABLE "software_packages"
    ADD CONSTRAINT "software_packages_category_id_download_categories_id_fk"
    FOREIGN KEY ("category_id") REFERENCES "download_categories"("id") ON DELETE set null;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "software_packages"
    ADD CONSTRAINT "software_packages_icon_image_id_media_assets_id_fk"
    FOREIGN KEY ("icon_image_id") REFERENCES "media_assets"("id") ON DELETE restrict;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS "software_packages_status_position_idx" ON "software_packages" ("status","position");
CREATE INDEX IF NOT EXISTS "software_packages_platform_idx" ON "software_packages" ("platform");
-- Uniqueness applies only to rows that are not deleted, so a slug becomes
-- reusable once the package that held it is gone.
CREATE UNIQUE INDEX IF NOT EXISTS "software_packages_slug_active_key" ON "software_packages" ("slug") WHERE "deleted_at" IS NULL;

-- ---------------------------------------------------------------------------
-- Every version ever published. The previous row is stamped rather than
-- overwritten, so "which build did we ship in March?" has an answer.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "software_releases" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "package_id" uuid NOT NULL,
  "version" varchar(60) DEFAULT '' NOT NULL,
  "file_format" varchar(16) DEFAULT '' NOT NULL,
  "file_name" varchar(200) DEFAULT '' NOT NULL,
  "file_size_bytes" bigint DEFAULT 0 NOT NULL,
  "drive_file_id" varchar(100) DEFAULT '' NOT NULL,
  "release_date" date,
  "release_notes" text DEFAULT '' NOT NULL,
  "published_at" timestamp with time zone DEFAULT now() NOT NULL,
  "published_by_id" uuid,
  "superseded_at" timestamp with time zone
);

DO $$ BEGIN
  ALTER TABLE "software_releases"
    ADD CONSTRAINT "software_releases_package_id_software_packages_id_fk"
    FOREIGN KEY ("package_id") REFERENCES "software_packages"("id") ON DELETE cascade;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS "software_releases_package_idx" ON "software_releases" ("package_id","published_at");
CREATE INDEX IF NOT EXISTS "software_releases_current_idx" ON "software_releases" ("package_id") WHERE "superseded_at" IS NULL;

-- ---------------------------------------------------------------------------
-- Installation documents. Small enough to live in our own storage and be
-- served with the access check applied, or to point at an approved Drive file.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "installation_documents" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" varchar(120) NOT NULL,
  "title" varchar(180) NOT NULL,
  "description" text DEFAULT '' NOT NULL,
  "category_id" uuid,
  "platforms" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "source" "document_source" DEFAULT 'drive' NOT NULL,
  "drive_file_id" varchar(100) DEFAULT '' NOT NULL,
  "storage_key" varchar(500) DEFAULT '' NOT NULL,
  "file_name" varchar(200) DEFAULT '' NOT NULL,
  "file_size_bytes" bigint DEFAULT 0 NOT NULL,
  "checksum" varchar(64),
  "file_version" integer DEFAULT 1 NOT NULL,
  "page_count" integer,
  "document_updated_at" date,
  "visibility" "resource_visibility" DEFAULT 'customers' NOT NULL,
  "security_reviewed_at" timestamp with time zone,
  "security_reviewed_by_id" uuid,
  "security_review_note" varchar(300) DEFAULT '' NOT NULL,
  "status" "content_status" DEFAULT 'draft' NOT NULL,
  "position" integer DEFAULT 0 NOT NULL,
  "published_slug" varchar(120),
  "published_data" jsonb,
  "published_at" timestamp with time zone,
  "publish_from" timestamp with time zone,
  "created_by_id" uuid,
  "updated_by_id" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "deleted_at" timestamp with time zone,
  "deleted_by_id" uuid,
  CONSTRAINT "installation_documents_published_slug_unique" UNIQUE("published_slug")
);

DO $$ BEGIN
  ALTER TABLE "installation_documents"
    ADD CONSTRAINT "installation_documents_category_id_download_categories_id_fk"
    FOREIGN KEY ("category_id") REFERENCES "download_categories"("id") ON DELETE set null;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS "installation_documents_status_position_idx" ON "installation_documents" ("status","position");
CREATE UNIQUE INDEX IF NOT EXISTS "installation_documents_slug_active_key" ON "installation_documents" ("slug") WHERE "deleted_at" IS NULL;

-- ---------------------------------------------------------------------------
-- Which guides belong with which packages.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "document_package_links" (
  "document_id" uuid NOT NULL,
  "package_id" uuid NOT NULL,
  CONSTRAINT "document_package_links_document_id_package_id_pk" PRIMARY KEY("document_id","package_id")
);

DO $$ BEGIN
  ALTER TABLE "document_package_links"
    ADD CONSTRAINT "document_package_links_document_id_installation_documents_id_fk"
    FOREIGN KEY ("document_id") REFERENCES "installation_documents"("id") ON DELETE cascade;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "document_package_links"
    ADD CONSTRAINT "document_package_links_package_id_software_packages_id_fk"
    FOREIGN KEY ("package_id") REFERENCES "software_packages"("id") ON DELETE cascade;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS "document_package_links_package_idx" ON "document_package_links" ("package_id");
