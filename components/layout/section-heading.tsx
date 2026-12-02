import * as React from "react"
import { cn } from "@/lib/utils"

interface SectionHeadingProps {
  eyebrow: string
  title: React.ReactNode
  /** Plain-text title used for line-masked reveals (static text only). */
  id?: string
  description?: React.ReactNode
  actions?: React.ReactNode
  align?: "left" | "center"
  as?: "h1" | "h2"
  size?: "section" | "masthead"
  tone?: "light" | "dark"
  className?: string
}

/**
 * Consistent section header: eyebrow with index dot, line-revealed title,
 * optional lead and right-aligned actions on wide screens.
 */
export function SectionHeading({
  eyebrow,
  title,
  id,
  description,
  actions,
  align = "left",
  as: Tag = "h2",
  size = "section",
  tone = "light",
  className,
}: SectionHeadingProps) {
  const dark = tone === "dark"
  const centered = align === "center"

  return (
    <div
      className={cn(
        "flex flex-col gap-6",
        centered ? "items-center text-center" : "md:flex-row md:items-end md:justify-between",
        className
      )}
    >
      <div className={cn("min-w-0", centered ? "max-w-3xl" : "max-w-3xl")}>
        <p
          className={cn(
            "text-eyebrow mb-4 flex items-center gap-3",
            centered && "justify-center",
            dark ? "text-[#8fb6ff]" : "text-primary"
          )}
        >
          <span data-motion="softReveal">{eyebrow}</span>
        </p>
        <Tag
          id={id}
          data-motion="lines"
          className={cn(
            size === "masthead" ? "text-masthead" : "text-section",
            dark ? "text-white" : "text-ink"
          )}
        >
          {title}
        </Tag>
        {description && (
          <p
            data-motion="softReveal"
            data-motion-delay="0.15"
            className={cn(
              "text-lead mt-4 max-w-2xl",
              centered && "mx-auto",
              dark ? "text-white/70" : "text-body"
            )}
          >
            {description}
          </p>
        )}
      </div>
      {actions && <div data-motion="softReveal" data-motion-delay="0.2" className="flex shrink-0 items-center gap-3">{actions}</div>}
    </div>
  )
}
