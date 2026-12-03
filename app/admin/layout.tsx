import type { Metadata } from "next"
import type * as React from "react"

/**
 * Root of the administration area. It deliberately renders none of the public
 * site's header, footer, preloader or floating actions. Every admin route is
 * request-time (session-dependent) and allowed to block on the server.
 */
export const instant = false

export const metadata: Metadata = {
  title: { default: "Admin Control Center", template: "%s · Admin · Saraswati Technologies" },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
}

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  // data-lenis-prevent: the site's smooth scrolling never captures input inside the admin.
  return (
    <div data-lenis-prevent className="admin-area flex min-h-dvh flex-1 flex-col">
      {children}
    </div>
  )
}
