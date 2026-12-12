"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Loader2, Save, Trash2 } from "lucide-react"
import { purgeAnalyticsAction, updateAnalyticsSettingsAction } from "@/app/admin/_actions/analytics"
import { Panel } from "@/components/admin/ui/primitives"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { AnalyticsSettings } from "@/lib/admin/validation/analytics"
import { cn } from "@/lib/utils"

/**
 * Analytics configuration.
 *
 * Each switch is labelled with what it actually does to a visitor, not with
 * its variable name. "Ask before collecting anything" is a sentence somebody
 * can weigh; `consentRequired` is not.
 */

function Toggle({
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  label: string
  description: string
  checked: boolean
  onChange: (next: boolean) => void
  disabled?: boolean
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 border-b border-[#edf1f7] py-3 last:border-0",
        disabled && "cursor-not-allowed opacity-50"
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 size-4 shrink-0 accent-[var(--color-primary)]"
      />
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold text-ink">{label}</span>
        <span className="block text-[12px] leading-relaxed text-muted-foreground">{description}</span>
      </span>
    </label>
  )
}

export function AnalyticsSettingsForm({
  initial,
  version,
  storage,
}: {
  initial: AnalyticsSettings
  version: number
  storage: { events: number; sessions: number; aggregates: number; expiring: number; oldest: Date | null }
}) {
  const router = useRouter()
  const [value, setValue] = React.useState<AnalyticsSettings>(initial)
  const [saving, setSaving] = React.useState(false)
  const [purging, setPurging] = React.useState(false)
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null)

  const set = <K extends keyof AnalyticsSettings>(key: K, next: AnalyticsSettings[K]) =>
    setValue((current) => ({ ...current, [key]: next }))

  async function save() {
    setSaving(true)
    setMessage(null)
    const result = await updateAnalyticsSettingsAction({ data: value, version })
    setSaving(false)
    setMessage({ ok: result.ok, text: result.ok ? (result.message ?? "Saved.") : result.error })
    if (result.ok) router.refresh()
  }

  async function purge() {
    setPurging(true)
    setMessage(null)
    const result = await purgeAnalyticsAction()
    setPurging(false)
    setMessage({ ok: result.ok, text: result.ok ? (result.message ?? "Done.") : result.error })
    if (result.ok) router.refresh()
  }

  return (
    <div className="space-y-5">
      <Panel title="Collection" description="The master switch, and what it covers">
        <Toggle
          label="Analytics enabled"
          description="Off means no event is accepted or recorded at all, and the public site stops asking visitors anything."
          checked={value.enabled}
          onChange={(next) => set("enabled", next)}
        />
        <Toggle
          label="Ask before collecting anything"
          description="A visitor sees a notice and chooses. Until they accept, no identifier exists and nothing is collected. Turning this off would collect first and ask later, which makes the notice meaningless."
          checked={value.consentRequired}
          onChange={(next) => set("consentRequired", next)}
          disabled={!value.enabled}
        />
      </Panel>

      <Panel title="What is measured">
        <Toggle label="Page views" description="Which pages are opened." checked={value.trackPageViews} onChange={(next) => set("trackPageViews", next)} disabled={!value.enabled} />
        <Toggle label="Section engagement" description="How long each marked part of a page was actually on screen and being read." checked={value.trackSectionEngagement} onChange={(next) => set("trackSectionEngagement", next)} disabled={!value.enabled} />
        <Toggle label="Calls to action" description="Clicks on elements marked for tracking. Never arbitrary clicks, never typed text." checked={value.trackClicks} onChange={(next) => set("trackClicks", next)} disabled={!value.enabled} />
        <Toggle label="Commerce" description="Product views, bag changes and the checkout funnel. Payments are always recorded by the server, whatever this says." checked={value.trackCommerce} onChange={(next) => set("trackCommerce", next)} disabled={!value.enabled} />
        <Toggle label="Software downloads" description="Download requests and guide opens on the download centre. A request is a button press, never a completed transfer — the file is delivered by Google Drive, which does not report back." checked={value.trackDownloads} onChange={(next) => set("trackDownloads", next)} disabled={!value.enabled} />
        <Toggle label="Live visitors" description="Approximate presence, held in Redis for 90 seconds at a time and never written to the database." checked={value.trackLiveVisitors} onChange={(next) => set("trackLiveVisitors", next)} disabled={!value.enabled} />
      </Panel>

      <Panel title="Whose activity is excluded" description="Excluded traffic is still recorded and labelled, so it can be inspected deliberately — never silently deleted">
        <Toggle label="Administrators" description="Staff browsing the public site while signed in to the admin panel." checked={value.excludeAdmins} onChange={(next) => set("excludeAdmins", next)} />
        <Toggle label="Local development" description="Anything served from localhost." checked={value.excludeLocalhost} onChange={(next) => set("excludeLocalhost", next)} />
        <Toggle label="Preview deployments" description="Branch builds, which nobody but the team visits." checked={value.excludePreview} onChange={(next) => set("excludePreview", next)} />
        <Toggle label="Known crawlers" description="Agents that identify themselves as bots. Conservative on purpose: a false positive would quietly remove a real visitor from every report." checked={value.excludeBots} onChange={(next) => set("excludeBots", next)} />
      </Panel>

      <Panel
        title="Retention"
        description={`Holding ${storage.events.toLocaleString()} events and ${storage.sessions.toLocaleString()} sessions · ${storage.aggregates.toLocaleString()} daily aggregates`}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[12.5px] font-semibold text-ink">Keep raw events for (days)</span>
            <Input
              type="number"
              min={7}
              max={400}
              value={value.rawRetentionDays}
              onChange={(event) => set("rawRetentionDays", Number(event.target.value))}
            />
            <span className="mt-1 block text-[11.5px] text-muted-foreground">
              Individual anonymous activity. 90 days unless your privacy notice says otherwise.
            </span>
          </label>
          <label className="block">
            <span className="mb-1 block text-[12.5px] font-semibold text-ink">Keep daily aggregates for (days)</span>
            <Input
              type="number"
              min={30}
              max={1825}
              value={value.aggregateRetentionDays}
              onChange={(event) => set("aggregateRetentionDays", Number(event.target.value))}
            />
            <span className="mt-1 block text-[11.5px] text-muted-foreground">
              Daily totals carry nobody&rsquo;s activity, so they can outlive the raw events safely.
            </span>
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#edf1f7] bg-[#fbfcfe] p-3.5">
          <p className="text-[12.5px] text-muted-foreground">
            {storage.expiring > 0 ? (
              <>
                <strong className="font-semibold text-ink">{storage.expiring.toLocaleString()}</strong> events are past
                this retention period and will be deleted on the next run.
              </>
            ) : (
              "Nothing is currently past its retention period."
            )}
            {storage.oldest && (
              <> Oldest event: {storage.oldest.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}.</>
            )}
          </p>
          <Button type="button" variant="outline" size="sm" className="gap-1.5 text-xs font-semibold" onClick={() => void purge()} disabled={purging}>
            {purging ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
            {purging ? "Deleting…" : "Delete expired now"}
          </Button>
        </div>
      </Panel>

      <Panel title="Reporting">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[12.5px] font-semibold text-ink">Reporting timezone</span>
            <Input value={value.reportingTimezone} onChange={(event) => set("reportingTimezone", event.target.value)} />
            <span className="mt-1 block text-[11.5px] text-muted-foreground">
              Timestamps are stored in UTC; days are bucketed in this zone. An IANA name, e.g. Asia/Kolkata.
            </span>
          </label>
          <label className="block">
            <span className="mb-1 block text-[12.5px] font-semibold text-ink">Default date range</span>
            <select
              value={value.defaultRange}
              onChange={(event) => set("defaultRange", event.target.value as AnalyticsSettings["defaultRange"])}
              className="h-10 w-full rounded-lg border border-[#e4e9f2] bg-white px-3 text-[13px] text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {["today", "7d", "30d", "90d", "month", "previous-month"].map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Panel>

      {message && (
        <p
          role="status"
          className={cn(
            "rounded-xl border px-4 py-3 text-[13px] font-medium",
            message.ok ? "border-[#c8eedb] bg-[#e8f8f0] text-[#0f7a4a]" : "border-[#ffd0d9] bg-[#ffecef] text-[#c0183b]"
          )}
        >
          {message.text}
        </p>
      )}

      <div className="flex justify-end">
        <Button type="button" size="sm" className="gap-1.5 text-xs font-bold" onClick={() => void save()} disabled={saving}>
          {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
          {saving ? "Saving…" : "Save settings"}
        </Button>
      </div>
    </div>
  )
}
