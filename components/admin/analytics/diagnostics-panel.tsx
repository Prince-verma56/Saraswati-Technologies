import { AlertTriangle, CheckCircle2, Info } from "lucide-react"
import { Panel } from "@/components/admin/ui/primitives"
import type { AnalyticsDiagnostics, DiagnosticFinding } from "@/lib/server/analytics/diagnostics"
import { cn } from "@/lib/utils"

/**
 * Why this report is empty.
 *
 * Shown instead of a bare "nothing recorded", because that sentence sends
 * somebody looking for a bug when the answer is almost always a filter. The
 * findings are ordered with the thing to act on first, and the raw
 * measurements are shown underneath so the conclusion can be checked rather
 * than taken on trust.
 */

const TONE: Record<DiagnosticFinding["severity"], { icon: typeof Info; className: string }> = {
  blocker: { icon: AlertTriangle, className: "text-[#c0183b]" },
  explanation: { icon: Info, className: "text-[#1559d6]" },
  ok: { icon: CheckCircle2, className: "text-[#0f7a4a]" },
}

export function DiagnosticsPanel({
  findings,
  diagnostics,
  timezone,
}: {
  findings: DiagnosticFinding[]
  diagnostics: AnalyticsDiagnostics
  timezone: string
}) {
  const time = (value: Date | null) =>
    value
      ? value.toLocaleString("en-GB", { timeZone: timezone, dateStyle: "medium", timeStyle: "short" })
      : "never"

  return (
    <Panel title="Why this is empty" description="Checked against the database just now">
      <ul className="space-y-3">
        {findings.map((finding) => {
          const tone = TONE[finding.severity]
          const Icon = tone.icon
          return (
            <li key={finding.title} className="flex gap-2.5 rounded-xl border border-[#edf1f7] bg-[#fbfcfe] p-3.5">
              <Icon className={cn("mt-0.5 size-4 shrink-0", tone.className)} aria-hidden />
              <div className="min-w-0 space-y-0.5">
                <p className="text-[13px] font-semibold text-ink">{finding.title}</p>
                <p className="text-[12.5px] leading-relaxed text-muted-foreground">{finding.detail}</p>
              </div>
            </li>
          )
        })}
      </ul>

      <dl className="mt-4 grid gap-3 border-t border-[#edf1f7] pt-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Tracking", value: diagnostics.trackingEnabled ? "Enabled" : "Disabled" },
          { label: "Consent required", value: diagnostics.consentRequired ? "Yes" : "No" },
          { label: "Deployment", value: diagnostics.deployment },
          { label: "Events ever recorded", value: diagnostics.totalEverRecorded.toLocaleString() },
          { label: "Clicks ever recorded", value: diagnostics.clicksEverRecorded.toLocaleString() },
          { label: "Last event", value: time(diagnostics.lastEventAt) },
          { label: "In the last minute", value: String(diagnostics.lastMinute) },
          {
            label: "In range",
            value: `${diagnostics.inRangeByClass.visitor} visitor · ${diagnostics.inRangeByClass.internal} internal · ${diagnostics.inRangeByClass.bot} bot`,
          },
        ].map((row) => (
          <div key={row.label}>
            <dt className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#8f9ab0]">{row.label}</dt>
            <dd className="mt-0.5 text-[13px] font-semibold capitalize text-ink">{row.value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  )
}
