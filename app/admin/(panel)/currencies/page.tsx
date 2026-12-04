import type { Metadata } from "next"
import { CurrencyManager } from "@/components/admin/currencies/currency-manager"
import { AccessDenied, PageHeader } from "@/components/admin/ui/primitives"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { listCurrenciesForAdmin, readRateHistory } from "@/lib/server/services/currency-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Currencies" }

export default async function CurrenciesPage() {
  const admin = await requireAdminPage()
  if (!can(admin, "currencies.view")) return <AccessDenied what="currencies" />

  const [{ settings, rows }, history] = await Promise.all([listCurrenciesForAdmin(), readRateHistory(25)])

  return (
    <>
      <PageHeader
        title="Currencies"
        description="Which currencies the site offers and at what rate. Prices are stored and invoiced in the base currency; everything else is an indicative conversion that only appears once a rate is published."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Currencies" }]}
      />
      <CurrencyManager
        settings={settings}
        rows={rows}
        history={history}
        canEdit={can(admin, "currencies.edit")}
        canPublish={can(admin, "currencies.publish")}
      />
    </>
  )
}
