/**
 * Whether this visitor has agreed to non-essential analytics.
 *
 * ## Why localStorage rather than a cookie
 *
 * A cookie is sent to the server on every single request, including the 133
 * prerendered public pages. Reading one in a layout makes all of them dynamic,
 * and sending an identifier on every asset request is more exposure than
 * counting page views needs. This is read in the browser, by the tracker,
 * and travels only inside an analytics beacon.
 *
 * It also means an unanswered banner costs nothing: no identifier exists until
 * somebody says yes.
 */

export type ConsentState = "granted" | "denied" | "unknown"

const STORAGE_KEY = "st_analytics_consent"
const CHANGE_EVENT = "st:analytics-consent"

/** Bumped if the wording or categories change materially, to re-ask. */
const CONSENT_VERSION = 1

interface StoredConsent {
  state: "granted" | "denied"
  version: number
  at: number
}

function read(): StoredConsent | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredConsent
    if (parsed.version !== CONSENT_VERSION) return null
    if (parsed.state !== "granted" && parsed.state !== "denied") return null
    return parsed
  } catch {
    // Private mode, a full quota, or a corrupt value. Treat as unanswered:
    // the safe direction is to collect nothing.
    return null
  }
}

export function getConsent(): ConsentState {
  return read()?.state ?? "unknown"
}

export function setConsent(state: "granted" | "denied"): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ state, version: CONSENT_VERSION, at: Date.now() } satisfies StoredConsent)
    )
  } catch {
    // Unable to remember the answer. The banner will ask again, which is
    // preferable to tracking somebody who may have said no.
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: state }))
}

/**
 * Withdraws consent and removes the identifiers.
 *
 * Changing your mind has to actually undo something, or the control is
 * decorative. The stored ids are deleted here, so the next session — if the
 * visitor ever agrees again — cannot be joined to the previous one.
 */
export function revokeConsent(): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.removeItem("st_analytics_visitor")
    window.localStorage.removeItem("st_analytics_session")
  } catch {
    // Nothing to clear.
  }
  setConsent("denied")
}

export function onConsentChange(listener: (state: ConsentState) => void): () => void {
  if (typeof window === "undefined") return () => {}
  const handler = (event: Event) => listener((event as CustomEvent<ConsentState>).detail ?? getConsent())
  // Another tab answering the banner counts too.
  const storageHandler = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener(getConsent())
  }
  window.addEventListener(CHANGE_EVENT, handler)
  window.addEventListener("storage", storageHandler)
  return () => {
    window.removeEventListener(CHANGE_EVENT, handler)
    window.removeEventListener("storage", storageHandler)
  }
}
