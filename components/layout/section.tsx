import * as React from "react"
import { cn } from "@/lib/utils"

export interface SectionProps extends React.HTMLAttributes<HTMLElement> {
  as?: "section" | "div" | "article" | "aside"
  spacing?: "none" | "sm" | "md" | "lg" | "xl"
}

const spacingClasses = {
  none: "py-0",
  sm: "py-8 sm:py-12",
  md: "py-12 sm:py-16 md:py-20",
  lg: "py-16 sm:py-20 md:py-24 lg:py-28",
  xl: "py-20 sm:py-24 md:py-32",
}

/**
 * Standard semantic section wrapper providing consistent vertical rhythm across views.
 */
export function Section({
  as: Component = "section",
  spacing = "lg",
  className,
  children,
  ...props
}: SectionProps) {
  return (
    <Component
      className={cn(
        "relative w-full",
        spacingClasses[spacing],
        className
      )}
      {...props}
    >
      {children}
    </Component>
  )
}
