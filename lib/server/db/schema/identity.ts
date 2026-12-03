/** Administrators, roles, permissions, sessions and one-time tokens. */
import { boolean, index, pgTable, primaryKey, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core"
import { adminUserStatus, adminTokenPurpose } from "./enums"
import { createdAt, updatedAt } from "./columns"

export const adminRoles = pgTable("admin_roles", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: varchar("key", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 80 }).notNull(),
  description: text("description").notNull().default(""),
  /** System roles (Super Admin, Editor) cannot be deleted or renamed. */
  isSystem: boolean("is_system").notNull().default(false),
  /** Implicitly holds every permission; its permission set is not editable. */
  isSuperAdmin: boolean("is_super_admin").notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const adminPermissions = pgTable("admin_permissions", {
  key: varchar("key", { length: 64 }).primaryKey(),
  resource: varchar("resource", { length: 40 }).notNull(),
  action: varchar("action", { length: 20 }).notNull(),
  description: text("description").notNull(),
})

export const adminRolePermissions = pgTable(
  "admin_role_permissions",
  {
    roleId: uuid("role_id")
      .notNull()
      .references(() => adminRoles.id, { onDelete: "cascade" }),
    permissionKey: varchar("permission_key", { length: 64 })
      .notNull()
      .references(() => adminPermissions.key, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.roleId, table.permissionKey] })]
)

export const adminUsers = pgTable(
  "admin_users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Always stored lower-cased and trimmed. */
    email: varchar("email", { length: 254 }).notNull().unique(),
    name: varchar("name", { length: 120 }).notNull(),
    /** Null until an invitation is accepted. scrypt, self-describing format. */
    passwordHash: text("password_hash"),
    roleId: uuid("role_id")
      .notNull()
      .references(() => adminRoles.id, { onDelete: "restrict" }),
    status: adminUserStatus("status").notNull().default("invited"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    passwordChangedAt: timestamp("password_changed_at", { withTimezone: true }),
    createdById: uuid("created_by_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("admin_users_role_idx").on(table.roleId)]
)

export const adminSessions = pgTable(
  "admin_sessions",
  {
    /** SHA-256 of the random session token; the raw token only lives in the cookie. */
    id: varchar("id", { length: 64 }).primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    persistent: boolean("persistent").notNull().default(false),
    createdAt: createdAt(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: varchar("ip_address", { length: 64 }),
    userAgent: varchar("user_agent", { length: 400 }),
  },
  (table) => [index("admin_sessions_user_idx").on(table.userId), index("admin_sessions_expires_idx").on(table.expiresAt)]
)

/** Single-use invitation and password-reset tokens (stored hashed). */
export const adminTokens = pgTable(
  "admin_tokens",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    purpose: adminTokenPurpose("purpose").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdById: uuid("created_by_id"),
    createdAt: createdAt(),
  },
  (table) => [index("admin_tokens_user_idx").on(table.userId)]
)

/** Forgot-password requests awaiting administrator-assisted recovery. */
export const adminRecoveryRequests = pgTable(
  "admin_recovery_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    resolvedById: uuid("resolved_by_id"),
  },
  (table) => [index("admin_recovery_user_idx").on(table.userId)]
)
