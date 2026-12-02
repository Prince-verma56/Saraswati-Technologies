"use client"

import { useSyncExternalStore } from "react"

/** Tiny shared open/close state for the global search overlay (no provider needed). */
let isOpen = false
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

export function openSearch() {
  if (isOpen) return
  isOpen = true
  emit()
}

export function closeSearch() {
  if (!isOpen) return
  isOpen = false
  emit()
}

export function setSearchOpen(open: boolean) {
  if (open) openSearch()
  else closeSearch()
}

export function useSearchOpen() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => isOpen,
    () => false
  )
}
