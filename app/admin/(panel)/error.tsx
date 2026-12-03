"use client"

import { AlertTriangle, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"

/** Admin error boundary: no internal details are shown, only a reference digest. */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto mt-10 max-w-lg rounded-xl border border-[#e3e8f2] bg-white p-8 text-center shadow-[0_1px_2px_rgba(17,26,58,0.04)]">
      <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <AlertTriangle className="size-6" />
      </span>
      <h1 className="mt-4 text-lg font-semibold text-ink">This page could not be loaded</h1>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
        The server could not complete the request. If the problem continues, check that the database is reachable.
      </p>
      {error.digest && <p className="mt-3 font-mono text-[11px] text-muted-foreground">Reference: {error.digest}</p>}
      <Button className="mt-6 rounded-lg" onClick={reset}>
        <RotateCcw className="size-4" /> Try again
      </Button>
    </div>
  )
}
