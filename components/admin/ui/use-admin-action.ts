"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import type { ActionResult, FieldErrors } from "@/lib/admin/action-result"

/**
 * Runs an admin Server Action inside a transition: shows a toast, exposes
 * field errors for inline display and refreshes server data on success.
 * The server re-validates and re-authorises everything; this hook is UX only.
 */
export function useAdminAction() {
  const router = useRouter()
  const [pending, startTransition] = React.useTransition()
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({})
  const [formError, setFormError] = React.useState<string | null>(null)

  const run = React.useCallback(
    <T,>(
      action: () => Promise<ActionResult<T>>,
      options: { success?: string; refresh?: boolean; onSuccess?: (data: T | undefined) => void; silentError?: boolean } = {}
    ) =>
      new Promise<ActionResult<T>>((resolve) => {
        startTransition(async () => {
          let result: ActionResult<T>
          try {
            result = await action()
          } catch {
            result = { ok: false, error: "The server could not be reached. Check your connection and try again." }
          }
          if (result.ok) {
            setFieldErrors({})
            setFormError(null)
            const message = result.message ?? options.success
            if (message) toast.success(message)
            options.onSuccess?.(result.data)
            if (options.refresh !== false) router.refresh()
          } else {
            setFieldErrors(result.fieldErrors ?? {})
            setFormError(result.error)
            if (!options.silentError) toast.error(result.error)
          }
          resolve(result)
        })
      }),
    [router]
  )

  return { run, pending, fieldErrors, setFieldErrors, formError, setFormError }
}
