import type { ClientEventType } from "./events"

/**
 * The one way to mark an element for tracking.
 *
 * Spread onto any element:
 *
 *     <button {...track("product.add-to-bag", "Add to Bag", { event: "cart_add" })}>
 *
 * ## Why attributes rather than a hook or a wrapper
 *
 * A hook means every tracked element becomes a client component. A wrapper
 * means extra DOM inside layouts that were not built for it. Attributes are
 * inert in the markup, cost nothing when analytics is off, survive server
 * rendering, and are picked up by one delegated listener — including on
 * markup that did not exist when the page loaded.
 *
 * ## Why ids are built here rather than written by hand
 *
 * A typo in an id does not fail. It silently creates a second row in the
 * reports that looks like a different button, and nobody notices for months.
 * Building them from a slug through these helpers keeps `product.sap-hana.add-to-bag`
 * spelled the same way everywhere it appears.
 */

export interface TrackingAttributes {
  "data-analytics-id": string
  "data-analytics-label": string
  "data-analytics-event"?: ClientEventType
  "data-analytics-product"?: string
}

/**
 * Marks an element.
 *
 * `event` names what the click *means*; without it the click is recorded as a
 * generic call to action. `product` carries the slug, so product reports can
 * group by it without parsing the identifier back apart.
 */
export function track(
  id: string,
  label: string,
  options: { event?: ClientEventType; product?: string } = {}
): TrackingAttributes {
  return {
    "data-analytics-id": id,
    "data-analytics-label": label.slice(0, 200),
    ...(options.event ? { "data-analytics-event": options.event } : {}),
    ...(options.product ? { "data-analytics-product": options.product } : {}),
  }
}

/**
 * Identifiers are lower-case and dotted, and the ingestion schema enforces it.
 * A slug that arrives with capitals or spaces would be rejected at the server
 * and the click lost, so it is normalised at the point of use instead.
 */
export function slugPart(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
}

/** `home.featured-product.sap-s-4hana` */
export const productCardId = (context: string, slug: string) => `${context}.product.${slugPart(slug)}`

/** `product.sap-s-4hana.add-to-bag` */
export const productActionId = (slug: string, action: string) => `product.${slugPart(slug)}.${slugPart(action)}`
