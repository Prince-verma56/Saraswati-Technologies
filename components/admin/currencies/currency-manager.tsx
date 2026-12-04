"use client"

import * as React from "react"
import { AlertTriangle, Check, Eye, EyeOff, History, Save } from "lucide-react"
import { saveCurrencySettingsAction, saveRateAction, unpublishRateAction } from "@/app/admin/_actions/currencies"
import type { AdminCurrencyRow } from "@/lib/server/services/currency-service"
import type { CurrencySettings } from "@/lib/currency/types"
import { Button } from "@/components/ui/button"
import { FormError, SelectField, TextField } from "../ui/fields"
import { Badge, Panel, type Tone } from "../ui/primitives"
import { useAdminAction } from "../ui/use-admin-action"

export interface RateHistoryEntry {
  id: number
  targetCode: string
  previousRate: string | null
  newRate: string
  effectiveAt: string
  provenance: string
  notes: string
  changedByEmail: string | null
  changedAt: string
}

const today = () => new Date().toISOString().slice(0, 10)

/** What a visitor currently experiences for this currency. */
function rateState(row: AdminCurrencyRow): { label: string; tone: Tone; detail: string } {
  if (row.isBase) return { label: "Base", tone: "blue", detail: "Every price is stored and invoiced in this currency." }
  if (!row.currency.isEnabled) return { label: "Disabled", tone: "neutral", detail: "Hidden from the public selector." }
  if (!row.rate) return { label: "No rate", tone: "amber", detail: "Listed as unavailable; prices stay in the base currency." }
  if (row.rate.status !== "published") {
    return {
      label: row.rate.provenance === "external_unverified" ? "Unverified" : "Draft",
      tone: "amber",
      detail:
        row.rate.provenance === "external_unverified"
          ? "Imported from an outside reference and not yet approved. Visitors cannot select it."
          : "Saved but not published. Visitors cannot select it.",
    }
  }
  return { label: "Published", tone: "green", detail: "Visitors can select it and prices convert at this rate." }
}

function RateRow({ row, canEdit, canPublish, baseCode }: { row: AdminCurrencyRow; canEdit: boolean; canPublish: boolean; baseCode: string }) {
  const [rate, setRate] = React.useState(row.rate?.rate ?? "")
  const [effectiveAt, setEffectiveAt] = React.useState(row.rate?.effectiveAt.slice(0, 10) ?? today())
  const [notes, setNotes] = React.useState(row.rate?.notes ?? "")
  const { run, pending, fieldErrors } = useAdminAction()
  const state = rateState(row)
  const published = row.rate?.status === "published"

  if (row.isBase) {
    return (
      <div className="rounded-xl border border-[#cfe0ff] bg-[#e9f1ff] px-4 py-3.5">
        <div className="flex items-center justify-between gap-3">
          <span className="font-semibold text-ink">
            {row.currency.symbol} {row.currency.code} — {row.currency.name}
          </span>
          <Badge tone="blue">Base</Badge>
        </div>
        <p className="mt-1 text-[12.5px] text-muted-foreground">{state.detail}</p>
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-[#e3e8f2] bg-[#fbfcfe] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-ink">
          {row.currency.symbol} {row.currency.code} — {row.currency.name}
        </span>
        <Badge tone={state.tone}>{state.label}</Badge>
      </div>
      <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">{state.detail}</p>

      <fieldset disabled={!canEdit || pending} className="mt-3 grid gap-3 sm:grid-cols-3">
        <TextField
          label={`1 ${baseCode} =`}
          value={rate}
          onValueChange={setRate}
          error={fieldErrors.rate?.[0]}
          hint={`in ${row.currency.code}`}
          className="font-mono"
        />
        <TextField label="Effective from" type="date" value={effectiveAt} onValueChange={setEffectiveAt} error={fieldErrors.effectiveAt?.[0]} />
        <TextField label="Note" value={notes} onValueChange={setNotes} maxLength={300} error={fieldErrors.notes?.[0]} hint="Where the figure came from." />
      </fieldset>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          className="rounded-lg"
          disabled={!canEdit || pending || rate === ""}
          onClick={() => void run(() => saveRateAction({ targetCode: row.currency.code, rate, effectiveAt, notes, publish: false }))}
        >
          <Save className="size-4" /> Save draft
        </Button>
        <Button
          size="sm"
          className="rounded-lg"
          disabled={!canPublish || pending || rate === ""}
          onClick={() => void run(() => saveRateAction({ targetCode: row.currency.code, rate, effectiveAt, notes, publish: true }))}
        >
          <Eye className="size-4" /> {published ? "Republish" : "Approve & publish"}
        </Button>
        {published && (
          <Button
            variant="ghost"
            size="sm"
            className="rounded-lg text-muted-foreground"
            disabled={!canPublish || pending}
            onClick={() => void run(() => unpublishRateAction({ targetCode: row.currency.code }))}
          >
            <EyeOff className="size-4" /> Withdraw
          </Button>
        )}
      </div>
    </div>
  )
}

export function CurrencyManager({
  settings,
  rows,
  history,
  canEdit,
  canPublish,
}: {
  settings: CurrencySettings
  rows: AdminCurrencyRow[]
  history: RateHistoryEntry[]
  canEdit: boolean
  canPublish: boolean
}) {
  const [values, setValues] = React.useState(settings)
  const { run, pending, fieldErrors, formError } = useAdminAction()
  const publishedCount = rows.filter((row) => row.rate?.status === "published").length
  const unverified = rows.filter((row) => row.rate?.provenance === "external_unverified" && row.rate.status !== "published")

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <div className="min-w-0 space-y-6">
        <FormError message={formError} />

        {unverified.length > 0 && (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#fbe3b6] bg-[#fff6e6] px-4 py-3.5 text-[12.5px] leading-relaxed text-[#9a5b00]">
            <AlertTriangle aria-hidden="true" className="mt-px size-4 shrink-0" />
            <span>
              <strong>{unverified.map((row) => row.currency.code).join(", ")}</strong> hold figures taken from an outside reference and never approved here.
              They are not shown to visitors. Check each against the rate your business uses, then publish it.
            </span>
          </div>
        )}

        <Panel title="Exchange rates" description={`One rate per currency, expressed as how many units one ${settings.baseCode} buys.`}>
          <div className="grid gap-3">
            {rows.map((row) => (
              <RateRow key={row.currency.code} row={row} canEdit={canEdit} canPublish={canPublish} baseCode={settings.baseCode} />
            ))}
          </div>
        </Panel>

        <Panel
          title={
            <span className="flex items-center gap-2">
              <History aria-hidden="true" className="size-4 text-primary" /> Rate history
            </span>
          }
          description="Every change, with both sides of it."
        >
          {history.length === 0 ? (
            <p className="text-[13px] text-muted-foreground">No rate has been changed yet.</p>
          ) : (
            <ol className="space-y-2.5">
              {history.map((entry) => (
                <li key={entry.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-[#edf1f7] pb-2.5 last:border-0">
                  <span className="font-mono text-[12.5px] text-ink">
                    {entry.targetCode}: {entry.previousRate ?? "—"} → {entry.newRate}
                  </span>
                  <span className="text-[11.5px] text-muted-foreground">
                    {new Date(entry.changedAt).toLocaleString("en-IN")}
                    {entry.changedByEmail ? ` · ${entry.changedByEmail}` : ""}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
        <Panel title="On the public site">
          <div className="space-y-3">
            <Badge tone={publishedCount > 0 ? "green" : "neutral"}>
              {publishedCount > 0 ? `Offering ${publishedCount + 1} currencies` : `${settings.baseCode} only`}
            </Badge>
            <p className="flex flex-wrap gap-1.5">
              {rows
                .filter((row) => row.isBase || row.rate?.status === "published")
                .map((row) => (
                  <span key={row.currency.code} className="rounded-full bg-[#eef2f8] px-2 py-0.5 font-mono text-[11.5px] font-semibold text-[#4b5673]">
                    {row.currency.code}
                  </span>
                ))}
            </p>
            {publishedCount === 0 && (
              <p className="text-[12.5px] leading-relaxed text-muted-foreground">
                No rate is published, so the selector lists the other currencies as unavailable and every price stays in {settings.baseCode}.
              </p>
            )}
          </div>
        </Panel>

        <Panel title="Settings">
          <fieldset disabled={!canEdit || pending} className="grid gap-5">
            <SelectField
              label="Default display currency"
              value={values.defaultDisplayCode}
              onValueChange={(defaultDisplayCode) => setValues((current) => ({ ...current, defaultDisplayCode }))}
              options={rows.filter((row) => row.currency.isEnabled).map((row) => ({ value: row.currency.code, label: `${row.currency.code} — ${row.currency.name}` }))}
              hint="What a first-time visitor sees."
              error={fieldErrors.defaultDisplayCode?.[0]}
            />
            <TextField
              label="Rates stay recent for (hours)"
              inputMode="numeric"
              value={String(values.rateValidityHours)}
              onValueChange={(value) => {
                const digits = value.replace(/[^\d]/g, "")
                setValues((current) => ({ ...current, rateValidityHours: digits === "" ? 1 : Math.min(8760, Number.parseInt(digits, 10)) }))
              }}
              error={fieldErrors.rateValidityHours?.[0]}
              hint="720 is 30 days. Manually kept rates need a generous window."
            />
            <SelectField
              label="When a rate goes stale"
              value={values.staleRatePolicy}
              onValueChange={(value) => setValues((current) => ({ ...current, staleRatePolicy: value as CurrencySettings["staleRatePolicy"] }))}
              options={[
                { value: "show_with_notice", label: "Keep converting, and say it is out of date" },
                { value: "hide", label: "Stop converting until it is updated" },
              ]}
              error={fieldErrors.staleRatePolicy?.[0]}
            />
            <Button
              className="w-full rounded-lg"
              disabled={!canEdit || pending || JSON.stringify(values) === JSON.stringify(settings)}
              onClick={() => void run(() => saveCurrencySettingsAction(values))}
            >
              <Check className="size-4" /> Save settings
            </Button>
          </fieldset>
        </Panel>
      </aside>
    </div>
  )
}
