import * as React from "react"

/** A segment longer than this is allowed to wrap, so a narrow column cannot overflow. */
const MAX_UNBREAKABLE = 28

/**
 * Renders a postal address so it breaks at its commas, not inside a place name.
 *
 * Left to itself, "…Behind Ridhi Sidhi Mall, Sri Ganganagar, Rajasthan 335001"
 * strands "Sri" at the end of a line and starts the next with "Ganganagar",
 * which reads as two different places. Each comma-separated segment is wrapped
 * in a non-breaking span instead, so the address wraps the way an address
 * should. The address itself stays admin-editable — nothing here changes its
 * text, and an unusually long segment still wraps rather than overflowing.
 */
export function PostalAddress({ value, className }: { value: string; className?: string }) {
  const segments = value
    .split(",")
    .map((segment) => segment.trim())
    .filter(Boolean)

  return (
    <span className={className}>
      {segments.map((segment, index) => (
        <React.Fragment key={`${index}-${segment}`}>
          <span className={segment.length <= MAX_UNBREAKABLE ? "whitespace-nowrap" : undefined}>{segment}</span>
          {index < segments.length - 1 && <span>, </span>}
        </React.Fragment>
      ))}
    </span>
  )
}
