"use client"

import * as React from "react"

/**
 * Whether the visitor may open the restricted resources on this page.
 *
 * Asked once per page, and only when the page actually contains something
 * restricted — a catalogue of entirely public downloads never makes the
 * request at all.
 *
 * `null` means "not yet known", and the cards render their neutral state
 * while it is: a restricted card that said "Sign in" and then changed its
 * mind a moment later would be worse than one that waited.
 */
export interface EntitlementState {
  signedIn: boolean
  verified: boolean
  entitled: boolean
}

export function useDownloadEntitlement(needed: boolean): EntitlementState | null {
  const [state, setState] = React.useState<EntitlementState | null>(null)

  React.useEffect(() => {
    if (!needed) return
    let cancelled = false
    void fetch("/api/downloads/session", { headers: { Accept: "application/json" } })
      .then((response) => (response.ok ? (response.json() as Promise<EntitlementState>) : null))
      .then((data) => {
        // Treat an unreachable server as "not entitled": the restricted card
        // then offers sign-in, and the guarded route is still the thing that
        // decides. Guessing the other way would offer a button that 401s.
        if (!cancelled) setState(data ?? { signedIn: false, verified: false, entitled: false })
      })
      .catch(() => {
        if (!cancelled) setState({ signedIn: false, verified: false, entitled: false })
      })
    return () => {
      cancelled = true
    }
  }, [needed])

  return state
}
