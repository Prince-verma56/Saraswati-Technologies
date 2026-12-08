"use client"

import * as React from "react"

/**
 * Starts a card's hover fill from where the pointer entered it.
 *
 * Two custom properties, `--fx` and `--fy`, are written on the element and the
 * CSS reads them as the origin of a radial gradient. Deliberately only on
 * `pointerenter`, not on every `pointermove`: the fill is meant to grow from
 * where you arrived, and following the cursor would both look unsettled and
 * repaint a gradient on every frame.
 *
 * The element comes from the event, so no ref is needed and the handlers can
 * be spread onto any element. Keyboard focus clears the properties and the
 * fill falls back to the card's centre, which is what the CSS declares.
 */
export function usePointerOrigin<T extends HTMLElement = HTMLElement>() {
  const onPointerEnter = React.useCallback((event: React.PointerEvent<T>) => {
    if (event.pointerType === "touch") return
    const element = event.currentTarget
    const rect = element.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    element.style.setProperty("--fx", `${(((event.clientX - rect.left) / rect.width) * 100).toFixed(1)}%`)
    element.style.setProperty("--fy", `${(((event.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`)
  }, [])

  const onFocus = React.useCallback((event: React.FocusEvent<T>) => {
    event.currentTarget.style.removeProperty("--fx")
    event.currentTarget.style.removeProperty("--fy")
  }, [])

  return { onPointerEnter, onFocus }
}
