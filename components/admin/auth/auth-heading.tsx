import type * as React from "react"

/** Minimal heading for the sign-in screens (large, light, short supporting line). */
export function AuthHeading({ title, description }: { title: string; description?: React.ReactNode }) {
  return (
    <div className="mb-[clamp(1.25rem,3.4svh,2rem)]">
      <h1 className="text-[clamp(1.75rem,min(2.6vw,5svh),2.375rem)] font-medium leading-[1.12] tracking-[-0.03em] text-ink">{title}</h1>
      {description && <p className="mt-2.5 max-w-[22rem] text-[14px] leading-relaxed text-muted-foreground">{description}</p>}
    </div>
  )
}

/** Compact status or info line used above the auth forms. */
export function AuthNotice({ tone, children }: { tone: "success" | "info"; children: React.ReactNode }) {
  return (
    <div
      role="status"
      className={
        tone === "success"
          ? "mb-4 rounded-2xl bg-emerald-50 px-4 py-3 text-[13.5px] font-medium text-emerald-800"
          : "mb-4 rounded-2xl bg-[#eef3ff] px-4 py-3 text-[13.5px] text-deep-blue"
      }
    >
      {children}
    </div>
  )
}
