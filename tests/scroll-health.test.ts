import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import path from "node:path"
import { describe, it } from "node:test"
import { diagnoseScrollLock, OPEN_MODAL_SELECTOR, STRANDED_CONFIRMATIONS, type ScrollLockReading } from "@/lib/scroll-health"

const unlocked: ScrollLockReading = {
  preloaderActive: false,
  openModals: 0,
  viewportOverflowY: "visible",
  htmlInlineOverflowY: "",
  bodyInlineOverflowY: "",
  baseUiLockMarker: false,
}

const reading = (overrides: Partial<ScrollLockReading> = {}): ScrollLockReading => ({ ...unlocked, ...overrides })

describe("stranded scroll lock diagnosis", () => {
  it("leaves a healthy page alone", () => {
    const result = diagnoseScrollLock(unlocked)
    assert.equal(result.isLocked, false)
    assert.equal(result.isStranded, false)
  })

  it("never repairs while the intro curtain is holding the page", () => {
    const result = diagnoseScrollLock(reading({ preloaderActive: true, viewportOverflowY: "hidden" }))
    assert.equal(result.shouldBeLocked, true)
    assert.equal(result.isStranded, false)
  })

  it("never repairs while an overlay is open", () => {
    for (const locked of [
      reading({ openModals: 1, viewportOverflowY: "hidden" }),
      reading({ openModals: 2, htmlInlineOverflowY: "hidden", baseUiLockMarker: true }),
    ]) {
      assert.equal(diagnoseScrollLock(locked).isStranded, false)
    }
  })

  it("flags a lock that nothing on screen justifies", () => {
    // Each of these on its own is enough to freeze the page.
    for (const locked of [
      reading({ viewportOverflowY: "hidden" }),
      reading({ viewportOverflowY: "clip" }),
      reading({ htmlInlineOverflowY: "hidden" }),
      reading({ bodyInlineOverflowY: "hidden" }),
      reading({ baseUiLockMarker: true }),
    ]) {
      const result = diagnoseScrollLock(locked)
      assert.equal(result.isLocked, true)
      assert.equal(result.shouldBeLocked, false)
      assert.equal(result.isStranded, true)
    }
  })

  it("waits for a second reading, so a closing overlay is never fought", () => {
    // The repair only runs once this many consecutive readings agree, which is
    // what keeps it clear of Base UI's deferred release.
    assert.ok(STRANDED_CONFIRMATIONS >= 2)
  })
})

/**
 * Scroll containment belongs on modal surfaces only.
 *
 * Lenis treats a contained scroller sitting at its top or bottom as owning the
 * gesture, and `overscroll-behavior: contain` then stops the browser chaining
 * to the page — so a non-modal panel with containment freezes the page
 * whenever the pointer is over it at its limit. On a modal that is correct
 * (the page behind must not move) and those surfaces carry
 * `data-lenis-prevent`, which Lenis honours before it ever reaches this check.
 */
describe("the open-overlay selector covers every Base UI overlay that locks", () => {
  // A select's listbox locks the page with `body { overflow: hidden }`, but Base
  // UI renders it through a positioner whose popup is `role="presentation"` and
  // puts `role="listbox"` on an inner node with no `data-open`. Matching only
  // `role="dialog"` read that as "nothing open", so the repair tore out a live
  // lock; Base UI then wrote its snapshot back on close and left the document
  // locked with nothing on screen — and because the lock is an inline style, it
  // survived client-side navigation and froze whatever page came next.
  it("matches a positioned overlay whose popup is only role=presentation", () => {
    assert.ok(
      OPEN_MODAL_SELECTOR.includes("[data-open][data-side]"),
      "positioned Base UI overlays (select, menu, popover) must count as open",
    )
  })

  it("still matches dialogs, sheets and drawers", () => {
    assert.ok(OPEN_MODAL_SELECTOR.includes('[role="dialog"][data-open]'))
    assert.ok(OPEN_MODAL_SELECTOR.includes('[role="alertdialog"][data-open]'))
  })

  it("only ever matches an overlay that is actually open", () => {
    for (const clause of OPEN_MODAL_SELECTOR.split(",")) {
      assert.ok(
        clause.includes("[data-open]"),
        `"${clause.trim()}" would match a closed overlay and suppress every repair`,
      )
    }
  })
})

describe("scroll containment is limited to modal surfaces", () => {
  const root = path.join(process.cwd(), "components")

  function walk(dir: string): string[] {
    return readdirSync(dir).flatMap((entry) => {
      const full = path.join(dir, entry)
      if (statSync(full).isDirectory()) return entry === "admin" ? [] : walk(full)
      return full.endsWith(".tsx") ? [full] : []
    })
  }

  it("has no contained scroller outside a data-lenis-prevent surface", () => {
    const offenders = walk(root).filter((file) => {
      const source = readFileSync(file, "utf8")
      return source.includes("overscroll-contain") && !source.includes("data-lenis-prevent")
    })
    assert.deepEqual(
      offenders.map((file) => path.relative(process.cwd(), file)),
      [],
      "Add data-lenis-prevent (modal) or drop overscroll-contain (non-modal)."
    )
  })
})

describe("the smooth scroller re-measures when the page's length changes", () => {
  // Lenis reads its scroll limit from `<html>` and watches that element for
  // resizes. `<html>` is sized by the initial containing block, so it does not
  // resize when the App Router swaps one route's content for another's. The
  // limit then stays at the previous measurement, and the page stops dead at the
  // old route's maximum: navigating from a short route to a long one left the
  // destination unscrollable thousands of pixels from its bottom.
  const provider = readFileSync(
    path.join(process.cwd(), "components/providers/smooth-scroll-provider.tsx"),
    "utf8",
  )
  const routeManager = readFileSync(
    path.join(process.cwd(), "components/providers/route-scroll-manager.tsx"),
    "utf8",
  )

  it("watches <body>, the element that actually grows", () => {
    assert.match(
      provider,
      /new ResizeObserver\(/,
      "the provider must observe the page's size itself; Lenis' own observer watches <html> and misses route swaps",
    )
    assert.match(provider, /bodyResizeObserver\.observe\(document\.body\)/)
  })

  it("re-measures rather than only reacting to window resizes", () => {
    assert.match(provider, /lenis\.resize\(\)/)
  })

  it("exposes a re-measure so navigation does not wait for the debounce", () => {
    assert.match(provider, /resize: \(\) => void/, "the context must expose resize()")
    assert.match(
      routeManager,
      /const \{ scrollTo, resize \} = useSmoothScroll\(\)/,
      "the route manager must take resize() from the context",
    )
    assert.ok(
      /previousPathname\.current = pathname[\s\S]{0,800}?resize/.test(routeManager),
      "the route manager must re-measure when the pathname changes",
    )
  })
})
