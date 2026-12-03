import type * as React from "react"
import { AdminShell } from "@/components/admin/shell/admin-shell"
import { requireAdminPage } from "@/lib/server/auth/page-guard"

/** Authenticated admin area: no valid session → redirect to the login page. */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdminPage()
  return <AdminShell admin={admin}>{children}</AdminShell>
}
