"use client"

import * as React from "react"
import { getConsent, onConsentChange, type ConsentState } from "@/lib/analytics/consent"

/**
 * The visitor's analytics answer, as a React value.
 *
 * `useSyncExternalStore` rather than an effect that calls `setState`: consent
 * lives in localStorage, which is an external store, and reading it in an
 * effect means rendering once with the wrong answer and again with the right
 * one. The server snapshot is `"unknown"`, which is what the server genuinely
 * knows — so the first client render matches the markup exactly and hydration
 * stays clean.
 *
 * The same pattern the currency provider uses for its cookie, for the same
 * reason.
 */
export function useConsent(): ConsentState {
  return React.useSyncExternalStore(
    onConsentChange,
    getConsent,
    // Nothing is known on the server, and nothing may be assumed.
    () => "unknown" as const
  )
}
