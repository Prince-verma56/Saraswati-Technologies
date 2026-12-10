/**
 * Customer identity: the people who buy, as opposed to the people who run the
 * site.
 *
 * ## Why these are separate tables from `admin_users`
 *
 * They are separate because the two populations must never be able to become
 * each other. A customer row carries no role and no permission column, so
 * there is no field a registration could set, a bug could flip or a crafted
 * payload could smuggle that would grant administrative access — the privilege
 * simply does not exist in this shape. Sharing one table with a `type` column
 * would put that one mistake back on the table.
 *
 * ## What is stored, and what is not
 *
 * Never the password: only an Argon2/scrypt digest from the same hasher the
 * admin side uses. Never a session token or a verification link: only the
 * SHA-256 digest, so a database leak yields nothing that can be replayed.
 */
import { boolean, index, integer, pgTable, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core"
import { createdAt, updatedAt } from "./columns"

export const customers = pgTable(
  "customers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: varchar("email", { length: 254 }).notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    phone: varchar("phone", { length: 30 }).notNull().default(""),
    company: varchar("company", { length: 160 }).notNull().default(""),

    /** Argon2/scrypt digest from lib/server/auth/crypto. Never a password. */
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),

    /**
     * Set when the address is proven. Until then the account exists but cannot
     * sign in: an unverified address is an unproven claim to somebody's
     * identity, and letting it hold an account lets a stranger squat on it.
     */
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),

    /** active | suspended. No role, by design. */
    status: varchar("status", { length: 16 }).notNull().default("active"),

    /** Counts consecutive failures; cleared on success. Throttles brute force. */
    failedAttempts: integer("failed_attempts").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    lastSignedInAt: timestamp("last_signed_in_at", { withTimezone: true }),

    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    // Addresses are lower-cased before they reach here, so this is the
    // case-insensitive uniqueness the registration form promises.
    uniqueIndex("customers_email_key").on(table.email),
    index("customers_status_idx").on(table.status),
  ]
)

export const customerSessions = pgTable(
  "customer_sessions",
  {
    /** SHA-256 of the cookie value. The raw token exists only in the browser. */
    id: varchar("id", { length: 64 }).primaryKey(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    persistent: boolean("persistent").notNull().default(false),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: varchar("ip_address", { length: 45 }),
    userAgent: varchar("user_agent", { length: 400 }),
    createdAt: createdAt(),
  },
  (table) => [
    index("customer_sessions_customer_idx").on(table.customerId),
    index("customer_sessions_expiry_idx").on(table.expiresAt),
  ]
)

/**
 * Single-use links: e-mail verification and password reset.
 *
 * `usedAt` is what makes a link single-use, and it is checked in the same
 * statement that sets it, so two clicks on the same link cannot both succeed.
 */
export const customerTokens = pgTable(
  "customer_tokens",
  {
    /** SHA-256 of the token in the link. */
    id: varchar("id", { length: 64 }).primaryKey(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    /** verify_email | password_reset */
    purpose: varchar("purpose", { length: 24 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (table) => [
    index("customer_tokens_customer_idx").on(table.customerId, table.purpose),
    index("customer_tokens_expiry_idx").on(table.expiresAt),
  ]
)
