/**
 * Detecting and repairing a stranded page scroll lock.
 *
 * Two different systems are allowed to freeze the page: the brand intro curtain
 * (our own CSS, while `data-site-preloader-active` is set) and Base UI, which
 * locks the viewport scroller whenever a dialog, sheet or drawer is open.
 *
 * Base UI's lock is reference-counted in a module-level singleton and restores
 * a *snapshot* of the inline styles it took when locking. That design has edge
 * cases this site can reach: two overlays whose open and close overlap, a
 * resize mid-teardown, or a lock attempted while the intro curtain already
 * holds the page. When one of them lands, `<html>` (and sometimes `<body>`)
 * keeps `overflow: hidden` with no overlay on screen, and the page is dead
 * until a full reload. Restarting Lenis does not help, because the lock is in
 * the document's own inline styles.
 *
 * So rather than trying to out-guess the library, the page checks its own
 * health: if it is locked while nothing that may lock it is open, the lock is
 * stale and gets cleared.
 *
 * The reading is split from the decision so the decision can be tested without
 * a DOM.
 */

/** Everything the diagnosis needs, read from the document in one pass. */
export interface ScrollLockReading {
  /** The intro curtain is up and is meant to be holding the page. */
  preloaderActive: boolean
  /** Dialogs, sheets and drawers that are open right now. */
  openModals: number
  /** Computed `overflow-y` of whichever element scrolls the viewport. */
  viewportOverflowY: string
  /** Inline `overflow-y` written directly onto the elements. */
  htmlInlineOverflowY: string
  bodyInlineOverflowY: string
  /** Base UI's own marker attribute on `<html>`. */
  baseUiLockMarker: boolean
}

export interface ScrollDiagnosis {
  /** Something on screen legitimately wants the page held still. */
  shouldBeLocked: boolean
  /** The page cannot currently be scrolled. */
  isLocked: boolean
  /** Locked with nothing to justify it — this is the fault we repair. */
  isStranded: boolean
}

const BLOCKING = /hidden|clip/

export function diagnoseScrollLock(reading: ScrollLockReading): ScrollDiagnosis {
  const shouldBeLocked = reading.preloaderActive || reading.openModals > 0
  const isLocked =
    reading.baseUiLockMarker ||
    BLOCKING.test(reading.viewportOverflowY) ||
    BLOCKING.test(reading.htmlInlineOverflowY) ||
    BLOCKING.test(reading.bodyInlineOverflowY)

  return { shouldBeLocked, isLocked, isStranded: isLocked && !shouldBeLocked }
}

/**
 * How many consecutive stranded readings are needed before repairing.
 *
 * An overlay's closing animation finishes slightly before Base UI releases its
 * lock (the release is deferred by a zero-delay timeout), so a single stranded
 * reading can be a false positive. Requiring two means we never fight a lock
 * the library is already putting down, while a genuinely dead page recovers as
 * soon as the reader tries to scroll it.
 */
export const STRANDED_CONFIRMATIONS = 2

/**
 * Selector for anything open that is allowed to be holding the page still.
 *
 * This has to match *every* Base UI overlay that takes the scroll lock, not
 * just the obvious ones, because `shouldBeLocked` is what stops the repair from
 * tearing out a lock that is still in use.
 *
 * Dialogs, sheets and drawers are easy: they carry `role="dialog"`. Positioned
 * overlays — a select's listbox, a menu, a popover — are not. Base UI renders
 * those through a positioner whose popup element is `role="presentation"`, and
 * puts the real `role="listbox"` on an inner node that carries no `data-open`
 * at all. Matching on role alone therefore reads a select as "nothing is open"
 * while its listbox is on screen and `body { overflow: hidden }` is live; the
 * repair then clears that lock underneath Base UI, whose reference-counted
 * singleton still believes it holds it and writes its snapshot back on close.
 * The page is left scroll-locked with nothing on screen, and because the lock
 * lives in the document's inline styles it survives client-side navigation —
 * so the frozen page is usually a *different* one from where the select was.
 *
 * `[data-open][data-side]` is the reliable mark of a positioned Base UI
 * overlay: the positioner sets `data-side`/`data-align` for placement, and
 * `data-open` only while it is on screen.
 */
export const OPEN_MODAL_SELECTOR =
  '[role="dialog"][data-open], [role="alertdialog"][data-open], [data-open][data-side]'

/** The inline properties Base UI's scroll lock writes, and therefore all we clear. */
const HTML_LOCK_PROPERTIES = ["overflow-y", "overflow-x", "scrollbar-gutter", "scroll-behavior"] as const
const BODY_LOCK_PROPERTIES = ["position", "height", "width", "box-sizing", "overflow-y", "overflow-x", "scroll-behavior"] as const

/**
 * A three-attribute check that is true whenever a lock *could* be present.
 *
 * Every lock this repairs writes an inline style or Base UI's marker, so a
 * document failing all three cannot be stranded. It exists so the health check
 * can run on wheel input without forcing a style recalculation on a page that
 * is scrolling perfectly well. A stylesheet-only lock — the intro curtain's
 * `!important` rule — is missed here by design: the curtain is a legitimate
 * lock and is never repaired.
 */
export function mayBeLocked(doc: Document): boolean {
  const html = doc.documentElement
  return (
    html.hasAttribute("data-base-ui-scroll-locked") ||
    BLOCKING.test(html.style.overflowY) ||
    BLOCKING.test(doc.body?.style.overflowY ?? "")
  )
}

export function readScrollLock(doc: Document): ScrollLockReading {
  const html = doc.documentElement
  const body = doc.body
  const view = doc.defaultView
  // Which element scrolls the viewport: <html> when it owns the overflow, else <body>.
  const htmlOverflow = view?.getComputedStyle(html).overflowY ?? "visible"
  const scroller = htmlOverflow !== "visible" ? html : body
  return {
    preloaderActive: html.dataset.sitePreloaderActive === "true",
    openModals: doc.querySelectorAll(OPEN_MODAL_SELECTOR).length,
    viewportOverflowY: view?.getComputedStyle(scroller).overflowY ?? "visible",
    htmlInlineOverflowY: html.style.overflowY,
    bodyInlineOverflowY: body?.style.overflowY ?? "",
    baseUiLockMarker: html.hasAttribute("data-base-ui-scroll-locked"),
  }
}

/**
 * Clears a stale lock. Only the inline properties the lock writes are removed,
 * so stylesheet rules — including the curtain's own `!important` lock and the
 * site's `scrollbar-gutter: stable` — are left exactly as they are.
 */
export function clearStrandedScrollLock(doc: Document): void {
  const html = doc.documentElement
  for (const property of HTML_LOCK_PROPERTIES) html.style.removeProperty(property)
  for (const property of BODY_LOCK_PROPERTIES) doc.body?.style.removeProperty(property)
  html.removeAttribute("data-base-ui-scroll-locked")
}
