import * as React from "react"
import { cn } from "@/lib/utils"

export interface ContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  as?: React.ElementType
  fluid?: boolean
}

/**
 * Standard responsive layout container adhering to the approved 1360-1440px max width
 * with fluid side gutters for desktop, tablet, and mobile breakpoints.
 */
export function Container({
  as: Component = "div",
  fluid = false,
  className,
  children,
  ...props
}: ContainerProps) {
  return (
    <Component
      className={cn(
        "w-full mx-auto px-4 sm:px-6 md:px-8 lg:px-12",
        fluid ? "max-w-full" : "max-w-[1400px]",
        className
      )}
      {...props}
    >
      {children}
    </Component>
  )
}
