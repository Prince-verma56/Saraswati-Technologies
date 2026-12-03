import "server-only"
import { createHash, createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual, type ScryptOptions } from "node:crypto"
import { getSessionSecret } from "../env"

/**
 * Password hashing with scrypt (memory-hard; OWASP-recommended parameters
 * N=2^17, r=8, p=1). The stored string is self-describing —
 * `scrypt$N$r$p$salt$hash` — so parameters can be raised later and old hashes
 * are transparently upgraded on the next successful login.
 */
const PRODUCTION_COST = { N: 2 ** 17, r: 8, p: 1 }
// The automated test suite uses a lower cost so it runs in seconds. The format
// still records the parameters, and production hashes are never this weak.
const TEST_COST = { N: 2 ** 12, r: 8, p: 1 }
const KEY_LENGTH = 64
const SALT_BYTES = 16

export const PASSWORD_MIN_LENGTH = 12
export const PASSWORD_MAX_LENGTH = 128

function currentCost() {
  return process.env.NODE_ENV === "test" ? TEST_COST : PRODUCTION_COST
}

function scrypt(password: string, salt: Buffer, cost: { N: number; r: number; p: number }): Promise<Buffer> {
  const options: ScryptOptions = { ...cost, maxmem: 256 * cost.N * cost.r + 1024 * 1024 }
  return new Promise((resolve, reject) => {
    scryptCallback(password.normalize("NFKC"), salt, KEY_LENGTH, options, (error, key) => {
      if (error) reject(error)
      else resolve(key)
    })
  })
}

export async function hashPassword(password: string): Promise<string> {
  if (password.length > PASSWORD_MAX_LENGTH) throw new Error("Password too long")
  const cost = currentCost()
  const salt = randomBytes(SALT_BYTES)
  const key = await scrypt(password, salt, cost)
  return ["scrypt", cost.N, cost.r, cost.p, salt.toString("base64url"), key.toString("base64url")].join("$")
}

interface ParsedHash {
  cost: { N: number; r: number; p: number }
  salt: Buffer
  key: Buffer
}

function parseHash(stored: string): ParsedHash | null {
  const parts = stored.split("$")
  if (parts.length !== 6 || parts[0] !== "scrypt") return null
  const [N, r, p] = parts.slice(1, 4).map(Number)
  if (![N, r, p].every((value) => Number.isInteger(value) && value > 0)) return null
  return { cost: { N, r, p }, salt: Buffer.from(parts[4], "base64url"), key: Buffer.from(parts[5], "base64url") }
}

export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  if (password.length > PASSWORD_MAX_LENGTH) return false
  const parsed = stored ? parseHash(stored) : null
  if (!parsed) {
    // Spend comparable time when there is no hash, so response timing does not
    // reveal whether an account exists.
    await scrypt(password, randomBytes(SALT_BYTES), currentCost())
    return false
  }
  const candidate = await scrypt(password, parsed.salt, parsed.cost)
  return candidate.length === parsed.key.length && timingSafeEqual(candidate, parsed.key)
}

export function passwordNeedsRehash(stored: string): boolean {
  const parsed = parseHash(stored)
  if (!parsed) return true
  const cost = currentCost()
  return parsed.cost.N < cost.N || parsed.cost.r !== cost.r || parsed.cost.p !== cost.p
}

/** URL-safe random token with 256 bits of entropy. */
export function generateToken(): string {
  return randomBytes(32).toString("base64url")
}

/**
 * Session, invitation and reset tokens are stored only as HMAC-SHA-256 digests
 * keyed by ADMIN_SESSION_SECRET. The raw value never touches the database, and
 * a database copy alone cannot be used to forge or test tokens. Rotating the
 * secret invalidates every outstanding session and link.
 */
export function hashToken(token: string): string {
  return createHmac("sha256", getSessionSecret()).update(token).digest("hex")
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex")
}

const COMMON_PASSWORDS = new Set([
  "password1234",
  "123456789012",
  "qwertyuiop12",
  "administrator",
  "admin1234567",
  "welcome12345",
  "letmein12345",
  "passw0rd1234",
  "changeme1234",
  "saraswati123",
  "saraswati@123",
  "saraswatitech",
])

/** Returns a reason when the password is unacceptable; null when it is fine. */
export function passwordPolicyError(password: string, context: { email?: string; name?: string } = {}): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) return `Use at least ${PASSWORD_MIN_LENGTH} characters.`
  if (password.length > PASSWORD_MAX_LENGTH) return `Use at most ${PASSWORD_MAX_LENGTH} characters.`
  const lower = password.toLowerCase()
  if (COMMON_PASSWORDS.has(lower)) return "This password is too common."
  if (/^(.)\1+$/.test(password)) return "Avoid repeating a single character."
  const localPart = context.email?.split("@")[0]?.toLowerCase()
  if (localPart && localPart.length >= 4 && lower.includes(localPart)) return "The password must not contain your e-mail name."
  return null
}
