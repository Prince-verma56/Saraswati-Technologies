import "server-only"
import { z } from "zod"
import type { ActionResult, FieldErrors } from "@/lib/admin/action-result"
import { DatabaseNotConfiguredError } from "./db/client"

export type ActionErrorCode = "unauthenticated" | "forbidden" | "not_found" | "conflict" | "invalid" | "rate_limited"

/** An expected failure whose message is safe to show to the administrator. */
export class ActionError extends Error {
  constructor(
    public readonly code: ActionErrorCode,
    message: string,
    public readonly fieldErrors?: FieldErrors
  ) {
    super(message)
    this.name = "ActionError"
  }
}

export function zodFieldErrors(error: z.ZodError): FieldErrors {
  const result: FieldErrors = {}
  for (const issue of error.issues) {
    const key = issue.path.length ? issue.path.join(".") : "_form"
    ;(result[key] ??= []).push(issue.message)
  }
  return result
}

/** Postgres unique-violation code, used to map slug clashes to field errors. */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  const pgError = (error as { cause?: { code?: string; constraint?: string }; code?: string; constraint?: string }) ?? {}
  const source = pgError.cause?.code ? pgError.cause : pgError
  return source.code === "23505" && (!constraint || source.constraint === constraint)
}

/**
 * Next.js signals redirect(), notFound() and dynamic-rendering bailouts by
 * throwing errors with a well-known digest; those must propagate untouched.
 */
export function isFrameworkControlFlow(error: unknown): boolean {
  const digest = (error as { digest?: unknown } | null)?.digest
  return typeof digest === "string" && /^(NEXT_|DYNAMIC_SERVER_USAGE|BAILOUT_TO_CLIENT_SIDE_RENDERING)/.test(digest)
}

/**
 * Converts any thrown value into an ActionResult. Framework control flow
 * (redirect, notFound) is re-thrown; unexpected errors are logged server-side and
 * reported generically so internals never reach the browser.
 */
export function toActionResult<T>(error: unknown): ActionResult<T> {
  if (isFrameworkControlFlow(error)) throw error
  if (error instanceof ActionError) {
    return { ok: false, error: error.message, fieldErrors: error.fieldErrors }
  }
  if (error instanceof z.ZodError) {
    return { ok: false, error: "Please correct the highlighted fields.", fieldErrors: zodFieldErrors(error) }
  }
  if (error instanceof DatabaseNotConfiguredError) {
    return { ok: false, error: "The database is not configured on this server." }
  }
  console.error("[admin] unexpected action error", error)
  return { ok: false, error: "Something went wrong. The change was not saved." }
}
