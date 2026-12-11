import { AlertTriangle, Check, CircleAlert, Clock, Lock, X } from "lucide-react"
import { Badge, Panel, type Tone } from "@/components/admin/ui/primitives"
import { READINESS_LABELS, type ProviderReadiness, type ReadinessState } from "@/lib/payments/readiness"
import { PROVIDER_PRESENTATION } from "@/lib/payments/types"
import type { LiveReadinessIssue } from "@/lib/server/payments/config"
import { cn } from "@/lib/utils"

/**
 * The payment readiness board.
 *
 * A server component with no form and no action, because there is nothing here
 * an administrator may change. Everything it shows is a boolean or a label
 * produced by the readiness service — the same service the checkout renders
 * from and `placeOrder` refuses from, so this page cannot disagree with what a
 * customer is actually offered.
 *
 * No credential reaches it. The types it takes have nowhere to put one.
 */

const STATE_TONE: Record<ReadinessState, Tone> = {
  ready: "green",
  setup_pending: "amber",
  verification_pending: "blue",
  unavailable: "neutral",
}

function Requirement({ met, label, detail }: { met: boolean; label: string; detail: string }) {
  return (
    <li className="flex gap-3 border-b border-[#edf1f7] py-3 last:border-0 last:pb-0 first:pt-0">
      <span
        className={cn(
          "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full",
          met ? "bg-[#e8f8f0] text-[#0f7a4a]" : "bg-[#fff6e6] text-[#9a5b00]"
        )}
        aria-hidden
      >
        {met ? <Check className="size-2.5" /> : <X className="size-2.5" />}
      </span>
      <span className="min-w-0 space-y-0.5">
        <span className="block text-[13px] font-semibold text-ink">
          {label}
          <span className="sr-only">: {met ? "met" : "outstanding"}</span>
        </span>
        <span className="block text-[12.5px] leading-relaxed text-muted-foreground">{detail}</span>
      </span>
    </li>
  )
}

function ProviderPanel({ provider }: { provider: ProviderReadiness }) {
  const presentation = PROVIDER_PRESENTATION[provider.id]
  const setup = provider.requirements.filter((entry) => entry.kind === "setup")
  const verification = provider.requirements.filter((entry) => entry.kind === "verification")

  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <span style={{ color: presentation.brandColor }}>{presentation.name}</span>
        </span>
      }
      description={presentation.audience}
      actions={<Badge tone={STATE_TONE[provider.state]}>{READINESS_LABELS[provider.state]}</Badge>}
    >
      {provider.state === "unavailable" && provider.ineligibleNote && (
        <p className="mb-4 rounded-xl bg-[#eef2f8] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#4b5673]">
          {provider.ineligibleNote}
        </p>
      )}

      <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Configuration</p>
      <ul className="mb-5">
        {setup.map((requirement) => (
          <Requirement key={requirement.id} {...requirement} />
        ))}
      </ul>

      <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Proven working</p>
      <ul>
        {verification.map((requirement) => (
          <Requirement key={requirement.id} {...requirement} />
        ))}
      </ul>
    </Panel>
  )
}

export function PaymentReadinessBoard({
  providers,
  issues,
  ready,
  mode,
  liveEnabled,
  appUrl,
  paypalEnvironment,
  paypalCurrency,
}: {
  providers: ProviderReadiness[]
  issues: LiveReadinessIssue[]
  ready: boolean
  mode: "demo" | "test" | "live"
  liveEnabled: boolean
  appUrl: string
  paypalEnvironment: "sandbox" | "live"
  paypalCurrency: string
}) {
  const blockers = issues.filter((issue) => issue.blocking)
  const checks = issues.filter((issue) => !issue.blocking)

  return (
    <div className="space-y-5">
      <Panel
        tone="dark"
        title="Live payment activation"
        description="Both switches, every time. Neither can be changed from this panel."
        actions={
          <Badge tone={liveEnabled ? "green" : "neutral"}>{liveEnabled ? "Real money can move" : "No money moves"}</Badge>
        }
      >
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "PAYMENT_MODE", value: mode },
            { label: "ENABLE_LIVE_PAYMENTS", value: liveEnabled ? "true" : "false" },
            { label: "Application URL", value: appUrl },
            { label: "PayPal", value: `${paypalEnvironment} · ${paypalCurrency}` },
          ].map((entry) => (
            <div key={entry.label} className="min-w-0">
              <dt className="text-[11px] font-bold uppercase tracking-wide text-white/50">{entry.label}</dt>
              <dd className="mt-1 truncate text-[13.5px] font-semibold text-white" title={entry.value}>
                {entry.value}
              </dd>
            </div>
          ))}
        </dl>

        <p className="mt-5 flex items-start gap-2 rounded-xl bg-white/[0.06] px-3.5 py-3 text-[12.5px] leading-relaxed text-white/70">
          <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>
            Gateway credentials and both activation switches live in the server environment and are not editable from
            the admin panel, by any role. Changing them is a deployment, not a setting — which is what keeps live
            charging from being switched on by whoever reaches this screen.
          </span>
        </p>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        {providers.map((provider) => (
          <ProviderPanel key={provider.id} provider={provider} />
        ))}
      </div>

      <Panel
        title="Before live payments"
        description={ready ? "No blockers remain." : "These stand between this deployment and taking real money."}
        actions={
          <Badge tone={blockers.length === 0 ? "green" : "red"}>
            {blockers.length === 0 ? "No blockers" : `${blockers.length} blocker${blockers.length === 1 ? "" : "s"}`}
          </Badge>
        }
      >
        {issues.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">Nothing outstanding.</p>
        ) : (
          <ul className="space-y-3">
            {[...blockers, ...checks].map((issue) => (
              <li
                key={`${issue.area}-${issue.problem.slice(0, 24)}`}
                className="flex gap-3 rounded-xl border border-[#edf1f7] bg-[#fafbfd] p-3.5"
              >
                {issue.blocking ? (
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[#c0183b]" aria-hidden />
                ) : (
                  <Clock className="mt-0.5 size-4 shrink-0 text-[#9a5b00]" aria-hidden />
                )}
                <div className="min-w-0 space-y-1">
                  <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                    {issue.area}
                    <Badge tone={issue.blocking ? "red" : "amber"} dot={false}>
                      {issue.blocking ? "Blocker" : "Check"}
                    </Badge>
                  </p>
                  <p className="text-[12.5px] leading-relaxed text-muted-foreground">{issue.problem}</p>
                  <p className="flex gap-1.5 text-[12.5px] leading-relaxed text-ink">
                    <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-[#1559d6]" aria-hidden />
                    <span>{issue.action}</span>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}
