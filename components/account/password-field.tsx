"use client"

import * as React from "react"
import { Eye, EyeOff } from "lucide-react"
import { Input } from "@/components/ui/input"

/**
 * A password input with a visibility toggle.
 *
 * The toggle is a real `<button>` with an accessible name that changes with
 * its state, so it is reachable and announced. `autoComplete` is set by the
 * caller rather than guessed: telling a password manager the difference
 * between a current and a new password is what stops it saving the wrong one.
 */
export function PasswordField({
  id,
  value,
  onValueChange,
  autoComplete,
  placeholder,
}: {
  id: string
  value: string
  onValueChange: (value: string) => void
  autoComplete: "current-password" | "new-password"
  placeholder?: string
}) {
  const [visible, setVisible] = React.useState(false)
  return (
    <div className="relative">
      <Input
        id={id}
        type={visible ? "text" : "password"}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        autoComplete={autoComplete}
        placeholder={placeholder}
        className="h-11 rounded-xl pr-11 text-sm"
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-muted-foreground transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
      </button>
    </div>
  )
}
