/**
 * Shape returned by every admin Server Action. Shared by server and client so
 * forms can show a summary message and inline field errors.
 */
export type FieldErrors = Record<string, string[]>

export type ActionResult<T = undefined> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; error: string; fieldErrors?: FieldErrors }

export function firstFieldError(errors: FieldErrors | undefined, field: string): string | undefined {
  return errors?.[field]?.[0]
}
