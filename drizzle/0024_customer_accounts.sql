-- Customer identity: accounts, sessions and single-use links.
--
-- Deliberately separate from the admin tables. A customer row has no role and
-- no permission column, so there is no field that a registration, a bug or a
-- crafted payload could use to obtain administrative access — the privilege
-- does not exist in this shape. One shared table with a "type" column would
-- put that single mistake back within reach.
--
-- Nothing replayable is stored: the password is a digest, and session and link
-- tokens are stored as their SHA-256, so a copy of this database yields no
-- usable credential.
--
-- Every statement is idempotent: re-running changes nothing.

CREATE TABLE IF NOT EXISTS "customers" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "email" varchar(254) NOT NULL,
  "name" varchar(120) NOT NULL,
  "phone" varchar(30) DEFAULT '' NOT NULL,
  "company" varchar(160) DEFAULT '' NOT NULL,
  "password_hash" varchar(255) NOT NULL,
  "email_verified_at" timestamp with time zone,
  "status" varchar(16) DEFAULT 'active' NOT NULL,
  "failed_attempts" integer DEFAULT 0 NOT NULL,
  "locked_until" timestamp with time zone,
  "last_signed_in_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

-- Addresses are lower-cased before insert, so this is the case-insensitive
-- uniqueness the registration form promises.
CREATE UNIQUE INDEX IF NOT EXISTS "customers_email_key" ON "customers" ("email");
CREATE INDEX IF NOT EXISTS "customers_status_idx" ON "customers" ("status");

CREATE TABLE IF NOT EXISTS "customer_sessions" (
  "id" varchar(64) PRIMARY KEY NOT NULL,
  "customer_id" uuid NOT NULL REFERENCES "customers"("id") ON DELETE cascade,
  "persistent" boolean DEFAULT false NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
  "ip_address" varchar(45),
  "user_agent" varchar(400),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "customer_sessions_customer_idx" ON "customer_sessions" ("customer_id");
CREATE INDEX IF NOT EXISTS "customer_sessions_expiry_idx" ON "customer_sessions" ("expires_at");

CREATE TABLE IF NOT EXISTS "customer_tokens" (
  "id" varchar(64) PRIMARY KEY NOT NULL,
  "customer_id" uuid NOT NULL REFERENCES "customers"("id") ON DELETE cascade,
  "purpose" varchar(24) NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "used_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "customer_tokens_customer_idx" ON "customer_tokens" ("customer_id", "purpose");
CREATE INDEX IF NOT EXISTS "customer_tokens_expiry_idx" ON "customer_tokens" ("expires_at");

-- An order may belong to an account, or to nobody: guest checkout stays
-- supported. ON DELETE SET NULL keeps the order if the account goes — a sale
-- is a business record and outlives the account that made it.
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "customer_id" uuid;
DO $$ BEGIN
  ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_customers_id_fk"
    FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE set null;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS "orders_customer_idx" ON "orders" ("customer_id", "created_at");
