import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import path from "node:path"
import { describe, it } from "node:test"
import { diagnoseScrollLock, STRANDED_CONFIRMATIONS, type ScrollLockReading } from "@/lib/scroll-health"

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
