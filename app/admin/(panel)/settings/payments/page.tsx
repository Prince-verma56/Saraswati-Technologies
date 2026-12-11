import type { Metadata } from "next"
import { PaymentReadinessBoard } from "@/components/admin/settings/payment-readiness"
import { AccessDenied, PageHeader } from "@/components/admin/ui/primitives"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { getAppUrl, livePaymentsEnabled, paymentMode } from "@/lib/server/env"
import { liveReadiness, paypalCurrency, paypalEnvironment } from "@/lib/server/payments/config"
import { paymentReadinessForAdmin } from "@/lib/server/payments/readiness"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Payment readiness" }

/**
 * What stands between this deployment and taking real money.
 *
 * ## Why there is nothing to edit here
 *
 * Credentials and the two live-payment switches live in the server
 * environment, and this page cannot write to it. That is deliberate rather
 * than unfinished: a panel that can turn on live charging is a panel that can
 * be used to turn on live charging by whoever gets into it, and the people who
 * administer content are not the people who should be able to start taking
 * payments. Changing any of this means changing the deployment's environment,
 * which is a deploy, with whatever review that carries.
 *
 * The permission is sensitive, so only a Super Admin can grant it. An Editor
 * cannot reach this page, and could change nothing if they did.
 */
export default async function PaymentReadinessPage() {
  const admin = await requireAdminPage()
  if (!can(admin, "payments.view")) return <AccessDenied what="payment readiness" />

  const [providers, readiness] = await Promise.all([
    paymentReadinessForAdmin(),
    Promise.resolve(liveReadiness()),
  ])

  return (
    <>
      <PageHeader
        title="Payment readiness"
        description="Gateway, webhook, currency and tax readiness for taking real payments."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Settings" }, { label: "Payment readiness" }]}
      />
      <PaymentReadinessBoard
        providers={providers}
        issues={readiness.issues}
        ready={readiness.ready}
        mode={paymentMode()}
        liveEnabled={livePaymentsEnabled()}
        appUrl={getAppUrl()}
        paypalEnvironment={paypalEnvironment()}
        paypalCurrency={paypalCurrency()}
      />
    </>
  )
}
