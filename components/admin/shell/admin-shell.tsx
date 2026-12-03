import type * as React from "react"
import { ADMIN_NAVIGATION } from "@/lib/admin/navigation"
import { can, canAny, type AdminContext } from "@/lib/server/auth/guards"
import { enquiryMetrics } from "@/lib/server/services/enquiry-service"
import { readSystemSettings } from "@/lib/server/services/settings-service"
import { pendingRecoveryRequests } from "@/lib/server/services/user-service"
import { AdminHeader, type HeaderNotification } from "./admin-header"
import { AdminSidebar } from "./admin-sidebar"

/**
 * Authenticated admin chrome. Navigation is filtered on the server from the
 * administrator's permissions (and module switches); hiding a link is only a
 * convenience — every page and action re-checks authorisation itself.
 */
export async function AdminShell({ admin, children }: { admin: AdminContext; children: React.ReactNode }) {
  const [system, enquiries, recovery] = await Promise.all([
    readSystemSettings(),
    can(admin, "enquiries.view") ? enquiryMetrics() : null,
    admin.isSuperAdmin ? pendingRecoveryRequests() : [],
  ])

  const allowed = ADMIN_NAVIGATION.flatMap((group) => group.items)
    .filter((item) => canAny(admin, item.permissions))
    .filter((item) => item.module !== "careers" || system.careersEnabled)
    .map((item) => item.href)

  const notifications: HeaderNotification[] = [
    ...recovery.map((request) => ({
      id: `recovery-${request.userId}`,
      title: `${request.name} requested password recovery`,
      detail: "Issue a reset link from their profile",
      href: `/admin/users/${request.userId}`,
    })),
    ...(enquiries && enquiries.new > 0
      ? [{ id: "enquiries-new", title: `${enquiries.new} new enquir${enquiries.new === 1 ? "y" : "ies"}`, detail: "Awaiting a first response", href: "/admin/enquiries?status=new" }]
      : []),
  ]

  return (
    <div className="admin-root min-h-dvh bg-[#f4f6fb] text-ink">
      <a href="#admin-main" className="sr-only z-50 rounded-lg bg-white px-4 py-2 font-semibold text-primary focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to content
      </a>
      <AdminSidebar allowed={allowed} badges={enquiries?.new ? { "/admin/enquiries": enquiries.new } : {}} />
      <div className="lg:pl-64">
        <AdminHeader
          allowed={allowed}
          badges={enquiries?.new ? { "/admin/enquiries": enquiries.new } : {}}
          user={{ name: admin.user.name, email: admin.user.email, roleName: admin.isSuperAdmin ? "Super Admin" : admin.role.name }}
          notifications={notifications}
        />
        <main id="admin-main" tabIndex={-1} className="mx-auto w-full max-w-[1440px] px-4 py-6 outline-none sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  )
}
