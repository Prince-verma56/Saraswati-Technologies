"use client"

import * as React from "react"
import { Check, Minus, Plus, ShieldCheck } from "lucide-react"
import { useCurrency } from "@/components/providers/currency-provider"
import { SalesQuoteLink } from "@/components/commerce/sales-quote-link"
import {
  durationsAvailableFor,
  findCell,
  reconcileSelection,
  userTiersAvailableFor,
  type ProductConfiguration,
} from "@/lib/pricing/configuration"
import { taxAmountFor } from "@/lib/pricing/format"
import { cn } from "@/lib/utils"

export interface MatrixSelection {
  months: number
  users: number
  /** Separate instances of the chosen configuration. */
  instances: number
}

interface MatrixConfiguratorProps {
  /** Shown in the message to sales, so they know what was asked for. */
  productTitle?: string
  productSlug: string
  config: ProductConfiguration
  value: MatrixSelection
  onChange: (next: MatrixSelection) => void
  taxRatePercent: number | null
  taxInclusive: boolean
  variant?: "panel" | "inline"
  className?: string
}

const MAX_INSTANCES = 10

/**
 * Access duration and user count as two independent controls.
 *
 * Moving one axis never resets the other: the chosen value is kept whenever the
 * resulting combination is published, and otherwise moved to the nearest
 * published value on that axis — not back to the first option.
 *
 * A combination the business has not priced is shown as unavailable rather than
 * being given a number. The prices here are not linear in either axis (two
 * months is not twice one month, fifty users is not fifty times one), so there
 * is nothing to compute: every figure is a published cell, and the server
 * re-reads the same cell before an order is created.
 */
export function MatrixConfigurator({
  productTitle,
  productSlug,
  config,
  value,
  onChange,
  taxRatePercent,
  taxInclusive,
  variant = "panel",
  className,
}: MatrixConfiguratorProps) {
  const { price, basePrice, base, currency } = useCurrency()
  const compact = variant === "inline"

  const cell = findCell(config, value.months, value.users)
  const availableTiers = userTiersAvailableFor(config, value.months)
  const availableDurations = durationsAvailableFor(config, value.users)

  const durationLabel = config.durations.find((d) => d.months === value.months)?.label ?? `${value.months} Months`
  const userLabel = config.userTiers.find((t) => t.users === value.users)?.label ?? `${value.users} Users`

  // What is on screen, carried into the message so the sales team does not
  // have to ask what was being looked at.
  const selectionLines = [
    `Access duration: ${durationLabel}`,
    `Users: ${userLabel}`,
    `Instances: ${value.instances}`,
  ]

  const move = (next: { months: number; users: number }, changed: "months" | "users") => {
    onChange({ ...value, ...reconcileSelection(config, next, changed) })
  }

  const setInstances = (next: number) => {
    const clamped = Math.min(MAX_INSTANCES, Math.max(1, Math.round(next)))
    if (clamped !== value.instances) onChange({ ...value, instances: clamped })
  }

  const lineTotal = cell ? cell.amount * value.instances : null
  const tax = lineTotal === null ? null : taxAmountFor(lineTotal, taxRatePercent, taxInclusive)
  const payable = lineTotal === null ? null : taxInclusive || tax === null ? lineTotal : lineTotal + tax

  return (
    <div className={cn("space-y-5", className)}>
      {/* ── Access duration ────────────────────────────────────────────── */}
      <fieldset className="space-y-2.5">
        <legend className="flex w-full flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-ink">Access duration</span>
          <span className="text-[11px] font-normal text-muted-foreground">As listed by Saraswati</span>
        </legend>
        <div role="radiogroup" aria-label="Access duration" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {config.durations.map((duration) => {
            const selected = value.months === duration.months
            const offered = availableDurations.has(duration.months)
            return (
              <Option
                key={duration.months}
                name={`duration-${productSlug}`}
                selected={selected}
                // An unpriced pairing is still selectable: picking it moves the
                // other axis to its nearest published value, which is friendlier
                // than a dead control.
                hint={offered || selected ? undefined : userTiersAvailableFor(config, duration.months).size > 0 ? "Changes users" : "Quoted"}
                onSelect={() => move({ months: duration.months, users: value.users }, "months")}
                label={duration.label}
              />
            )
          })}
        </div>
      </fieldset>

      {/* ── Users ──────────────────────────────────────────────────────── */}
      <fieldset className="space-y-2.5">
        <legend className="flex w-full flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-ink">Number of users</span>
          <span className="text-[11px] font-normal text-muted-foreground">Named users, not concurrent sessions</span>
        </legend>
        <div role="radiogroup" aria-label="Number of users" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {config.userTiers.map((tier) => {
            const selected = value.users === tier.users
            const offered = availableTiers.has(tier.users)
            return (
              <Option
                key={tier.users}
                name={`users-${productSlug}`}
                selected={selected}
                hint={offered || selected ? undefined : durationsAvailableFor(config, tier.users).size > 0 ? "Changes duration" : "Quoted"}
                onSelect={() => move({ months: value.months, users: tier.users }, "users")}
                label={tier.label}
              />
            )
          })}
        </div>
      </fieldset>

      {/* ── Instances ──────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border/60 py-2.5">
        <div className="min-w-0">
          <span className="block text-xs font-bold uppercase tracking-wider text-ink">Instances</span>
          <span className="block text-[11px] text-muted-foreground">Separate environments on this configuration</span>
        </div>
        <div className="flex items-center gap-1 rounded-xl border border-border/80 bg-surface-soft/70 p-1">
          <button
            type="button"
            onClick={() => setInstances(value.instances - 1)}
            disabled={value.instances <= 1}
            aria-label="One fewer instance"
            className="flex size-8 items-center justify-center rounded-lg border border-border bg-white text-ink transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Minus className="size-3.5" strokeWidth={2.6} />
          </button>
          <span className="w-9 text-center text-[13px] font-bold tabular-nums text-ink" aria-live="polite">
            {value.instances}
          </span>
          <button
            type="button"
            onClick={() => setInstances(value.instances + 1)}
            disabled={value.instances >= MAX_INSTANCES}
            aria-label="One more instance"
            className="flex size-8 items-center justify-center rounded-lg border border-border bg-white text-ink transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="size-3.5" strokeWidth={2.6} />
          </button>
        </div>
      </div>

      {/* ── Breakdown ──────────────────────────────────────────────────── */}
      {cell === null ? (
        <SalesQuoteLink tone="panel" productTitle={productTitle ?? productSlug} selection={selectionLines} />
      ) : (
        <div className={cn("space-y-2 rounded-2xl border border-border/70 bg-surface-soft/60", compact ? "p-3.5" : "p-4")}>
          <Row label={`${durationLabel} · ${userLabel}`} value={price(cell.amount)?.text ?? ""} muted />
          {value.instances > 1 && <Row label={`× ${value.instances} instances`} value={price(lineTotal!)?.text ?? ""} muted />}
          {cell.note && (
            <p className="flex items-start gap-1.5 text-[11px] leading-snug text-muted-foreground">
              <Check aria-hidden="true" className="mt-0.5 size-3 shrink-0 text-primary" />
              {cell.note}
            </p>
          )}
          {tax !== null && (
            <Row label={`${taxInclusive ? "Includes GST" : "Plus GST"} (${taxRatePercent}%)`} value={price(tax)?.text ?? ""} muted />
          )}
          <div className="flex items-baseline justify-between gap-3 border-t border-border/60 pt-2.5">
            <span className="text-[13px] font-bold text-ink">Total</span>
            <span className={cn("font-bold tabular-nums text-ink", compact ? "text-[1.0625rem]" : "text-[1.375rem]")}>
              {price(payable!)?.text}
            </span>
          </div>
          {currency.code !== base.code && (
            <p className="text-[11px] font-medium text-muted-foreground">Invoiced as {basePrice(payable!)}</p>
          )}
          <p className="flex items-start gap-1.5 text-[11px] leading-snug text-muted-foreground">
            <ShieldCheck aria-hidden="true" className="mt-0.5 size-3 shrink-0 text-primary" />
            Every figure is re-read from our published price list on the server before an order is created.
          </p>
        </div>
      )}

      {/* The offer to beat the listed price stands whether or not the current
          selection has one — a customer should not have to stumble onto an
          unpriced combination to discover that a discount is available. */}
      {cell !== null && <SalesQuoteLink productTitle={productTitle ?? productSlug} selection={selectionLines} />}
    </div>
  )
}

function Option({
  name,
  label,
  hint,
  selected,
  onSelect,
}: {
  name: string
  label: string
  hint?: string
  selected: boolean
  onSelect: () => void
}) {
  const hintId = React.useId()
  return (
    <label
      className={cn(
        "relative flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border px-2 py-2.5 text-center transition-[border-color,background-color,box-shadow] duration-300 motion-reduce:transition-none",
        "has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-primary/25",
        selected
          ? "border-primary bg-primary/[0.07] shadow-[0_0_0_1px_var(--primary)]"
          : "border-border/80 bg-surface hover:border-primary/40 hover:bg-surface-soft"
      )}
    >
      {/* The option is named by its value alone. The note about what else will
          move is a description, not part of the name, so a screen reader
          announces "50 Users", then the consequence. */}
      <input
        type="radio"
        name={name}
        className="sr-only"
        checked={selected}
        onChange={onSelect}
        aria-label={label}
        aria-describedby={hint ? hintId : undefined}
      />
      <span aria-hidden="true" className={cn("text-[13px] font-bold leading-tight", selected ? "text-primary" : "text-ink")}>
        {label}
      </span>
      {hint && (
        <span id={hintId} className="text-[10px] font-medium leading-tight text-muted-foreground">
          {hint}
        </span>
      )}
    </label>
  )
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-[12.5px]">
      <span className={cn("min-w-0", muted ? "text-muted-foreground" : "text-ink")}>{label}</span>
      <span className="shrink-0 font-semibold tabular-nums text-ink">{value}</span>
    </div>
  )
}
