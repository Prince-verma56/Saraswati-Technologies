import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  defaultSelection,
  durationsAvailableFor,
  findCell,
  lowestCellAmount,
  parseFusedLabel,
  reconcileSelection,
  resolveSelection,
  sellsByMatrix,
  userTiersAvailableFor,
  type ProductConfiguration,
} from "@/lib/pricing/configuration"

/**
 * The real SAP S/4HANA grid, which is the reason the matrix exists: two months
 * is not twice one month, and fifty users is not fifty times one user. Two of
 * the six cells are deliberately absent — the business does not sell them.
 */
const S4HANA: ProductConfiguration = {
  mode: "matrix",
  durations: [
    { months: 1, label: "1 Month" },
    { months: 2, label: "2 Months" },
    { months: 3, label: "3 Months" },
  ],
  userTiers: [
    { users: 1, label: "1 User" },
    { users: 50, label: "50 Users" },
  ],
  cells: [
    { months: 1, users: 1, amount: 5_900, note: "" },
    { months: 2, users: 1, amount: 9_440, note: "" },
    { months: 3, users: 1, amount: 10_620, note: "" },
    { months: 1, users: 50, amount: 177_000, note: "Dedicated server" },
  ],
}

describe("the duration × users grid", () => {
  it("prices a combination by lookup, never by multiplying", () => {
    assert.equal(findCell(S4HANA, 1, 1)?.amount, 5_900)
    // Twice the duration is not twice the price.
    assert.notEqual(findCell(S4HANA, 2, 1)?.amount, 2 * 5_900)
    assert.equal(findCell(S4HANA, 2, 1)?.amount, 9_440)
    // Fifty users is not fifty times one user.
    assert.notEqual(findCell(S4HANA, 1, 50)?.amount, 50 * 5_900)
    assert.equal(findCell(S4HANA, 1, 50)?.amount, 177_000)
  })

  it("treats an unpriced combination as not sold", () => {
    assert.equal(findCell(S4HANA, 2, 50), null)
    assert.equal(findCell(S4HANA, 3, 50), null)
  })

  it("opens on the cheapest published cell, matching the card's From figure", () => {
    assert.deepEqual(defaultSelection(S4HANA), { months: 1, users: 1 })
    assert.equal(lowestCellAmount(S4HANA), 5_900)
  })

  it("only offers the axes that are actually priced together", () => {
    assert.deepEqual([...userTiersAvailableFor(S4HANA, 1)].sort((a, b) => a - b), [1, 50])
    assert.deepEqual([...userTiersAvailableFor(S4HANA, 3)], [1])
    assert.deepEqual([...durationsAvailableFor(S4HANA, 50)], [1])
  })

  it("is inactive for a product with no grid", () => {
    assert.equal(sellsByMatrix(undefined), false)
    assert.equal(sellsByMatrix({ mode: "matrix", durations: [], userTiers: [], cells: [] }), false)
    assert.equal(sellsByMatrix({ ...S4HANA, mode: "legacy" }), false)
  })
})

describe("changing one axis never resets the other", () => {
  it("keeps the user count when the duration moves to a priced pairing", () => {
    assert.deepEqual(reconcileSelection(S4HANA, { months: 3, users: 1 }, "months"), { months: 3, users: 1 })
  })

  it("keeps the duration when the user count moves to a priced pairing", () => {
    assert.deepEqual(reconcileSelection(S4HANA, { months: 1, users: 50 }, "users"), { months: 1, users: 50 })
  })

  it("moves the OTHER axis — not the one just chosen — when the pairing is unsold", () => {
    // Asking for 50 users while on 3 months: 50 users is honoured, and the
    // duration drops to the only length it is sold at.
    assert.deepEqual(reconcileSelection(S4HANA, { months: 3, users: 50 }, "users"), { months: 1, users: 50 })
    // Asking for 3 months while on 50 users: the duration is honoured instead.
    assert.deepEqual(reconcileSelection(S4HANA, { months: 3, users: 50 }, "months"), { months: 3, users: 1 })
  })

  it("never silently falls back to the first option", () => {
    const next = reconcileSelection(S4HANA, { months: 2, users: 50 }, "users")
    assert.deepEqual(next, { months: 1, users: 50 })
    assert.equal(next.users, 50, "the axis the customer moved must survive")
  })

  it("lets a wholly unpriced option through, because it is quoted and not refused", () => {
    // A six-month term the business quotes rather than lists has no cell on
    // either axis. It must still be selectable so the configurator can offer
    // the sales route instead of silently refusing the click.
    const withQuotedTerm: ProductConfiguration = {
      ...S4HANA,
      durations: [...S4HANA.durations, { months: 6, label: "6 Months" }],
    }
    assert.deepEqual(reconcileSelection(withQuotedTerm, { months: 6, users: 1 }, "months"), { months: 6, users: 1 })
    assert.equal(findCell(withQuotedTerm, 6, 1), null, "and it carries no invented price")
  })
})

describe("bags saved before the axes were separated", () => {
  it("reads a fused label back into two values", () => {
    assert.deepEqual(parseFusedLabel("1 Month · 1 User"), { months: 1, users: 1 })
    assert.deepEqual(parseFusedLabel("3 Months · 50 Users"), { months: 3, users: 50 })
    // The catalogue contains the singular "2 Month · 1 User" too.
    assert.deepEqual(parseFusedLabel("2 Month · 1 User"), { months: 2, users: 1 })
  })

  it("refuses anything it cannot read with confidence", () => {
    assert.equal(parseFusedLabel("Dedicated server"), null)
    assert.equal(parseFusedLabel(""), null)
    assert.equal(parseFusedLabel(undefined), null)
    assert.equal(parseFusedLabel("1 Month"), null)
  })

  it("upgrades a legacy line to a real selection", () => {
    assert.deepEqual(resolveSelection(S4HANA, undefined, "1 Month · 50 Users"), { months: 1, users: 50 })
  })

  it("prefers what the line stored over its old label", () => {
    assert.deepEqual(resolveSelection(S4HANA, { months: 3, users: 1 }, "1 Month · 1 User"), { months: 3, users: 1 })
  })

  it("falls back to the default rather than leaving a line unconfigured", () => {
    assert.deepEqual(resolveSelection(S4HANA, undefined, "something unparseable"), { months: 1, users: 1 })
    // A stored combination that has since been withdrawn is repaired, not kept.
    assert.deepEqual(resolveSelection(S4HANA, { months: 2, users: 50 }, undefined), { months: 2, users: 1 })
  })
})
