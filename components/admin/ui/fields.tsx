"use client"

import * as React from "react"
import { AlertCircle } from "lucide-react"
import { cn } from "@/lib/utils"

export const inputClass =
  "w-full rounded-lg border border-[#dbe2ee] bg-white px-3 text-sm text-ink shadow-[0_1px_1px_rgba(17,26,58,0.03)] outline-none transition-[border-color,box-shadow] placeholder:text-[#9aa4b8] hover:border-[#c8d2e4] focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:bg-[#f4f6fb] disabled:text-muted-foreground aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/12"

interface FieldShellProps {
  id: string
  label: string
  required?: boolean
  hint?: React.ReactNode
  error?: string
  counter?: { length: number; max: number; ideal?: readonly [number, number] }
  children: React.ReactNode
  className?: string
}

/** Label, control, hint, live character count and inline error, correctly associated. */
export function FieldShell({ id, label, required, hint, error, counter, children, className }: FieldShellProps) {
  const counterTone = counter
    ? counter.length > counter.max
      ? "text-destructive"
      : counter.ideal && (counter.length < counter.ideal[0] || counter.length > counter.ideal[1]) && counter.length > 0
        ? "text-[#9a5b00]"
        : "text-muted-foreground"
    : ""
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[13px] font-semibold text-ink">
          {label}
          {required && (
            <span className="ml-0.5 text-destructive" aria-hidden="true">
              *
            </span>
          )}
          {required && <span className="sr-only"> (required to publish)</span>}
        </label>
        {counter && (
          <span className={cn("text-[11.5px] tabular-nums", counterTone)} aria-live="polite">
            {counter.length}/{counter.ideal ? `${counter.ideal[1]} ideal` : counter.max}
          </span>
        )}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} className="flex items-start gap-1.5 text-[12.5px] font-medium text-destructive">
          <AlertCircle aria-hidden="true" className="mt-px size-3.5 shrink-0" />
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[12.5px] leading-relaxed text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

type InputProps = Omit<React.ComponentProps<"input">, "onChange" | "value"> & {
  label: string
  value: string
  onValueChange: (value: string) => void
  hint?: React.ReactNode
  error?: string
  showCounter?: boolean
  ideal?: readonly [number, number]
  requiredToPublish?: boolean
}

export function TextField({ id, label, value, onValueChange, hint, error, showCounter, ideal, requiredToPublish, maxLength, className, ...props }: InputProps) {
  const generated = React.useId()
  const fieldId = id ?? generated
  return (
    <FieldShell
      id={fieldId}
      label={label}
      required={requiredToPublish ?? props.required}
      hint={hint}
      error={error}
      counter={showCounter && maxLength ? { length: value.length, max: maxLength, ideal } : undefined}
      className={className}
    >
      <input
        id={fieldId}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        maxLength={maxLength}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined}
        className={cn(inputClass, "h-10")}
        {...props}
      />
    </FieldShell>
  )
}

type TextAreaProps = Omit<React.ComponentProps<"textarea">, "onChange" | "value"> & {
  label: string
  value: string
  onValueChange: (value: string) => void
  hint?: React.ReactNode
  error?: string
  showCounter?: boolean
  ideal?: readonly [number, number]
  requiredToPublish?: boolean
}

export function TextAreaField({ id, label, value, onValueChange, hint, error, showCounter, ideal, requiredToPublish, maxLength, rows = 3, className, ...props }: TextAreaProps) {
  const generated = React.useId()
  const fieldId = id ?? generated
  return (
    <FieldShell
      id={fieldId}
      label={label}
      required={requiredToPublish ?? props.required}
      hint={hint}
      error={error}
      counter={showCounter && maxLength ? { length: value.length, max: maxLength, ideal } : undefined}
      className={className}
    >
      <textarea
        id={fieldId}
        value={value}
        rows={rows}
        onChange={(event) => onValueChange(event.target.value)}
        maxLength={maxLength}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined}
        className={cn(inputClass, "min-h-20 resize-y py-2.5 leading-relaxed")}
        {...props}
      />
    </FieldShell>
  )
}

export function SelectField({
  id,
  label,
  value,
  onValueChange,
  options,
  hint,
  error,
  requiredToPublish,
  placeholder,
  className,
  disabled,
}: {
  id?: string
  label: string
  value: string
  onValueChange: (value: string) => void
  options: { value: string; label: string; disabled?: boolean }[]
  hint?: React.ReactNode
  error?: string
  requiredToPublish?: boolean
  placeholder?: string
  className?: string
  disabled?: boolean
}) {
  const generated = React.useId()
  const fieldId = id ?? generated
  return (
    <FieldShell id={fieldId} label={label} required={requiredToPublish} hint={hint} error={error} className={className}>
      <select
        id={fieldId}
        value={value}
        disabled={disabled}
        onChange={(event) => onValueChange(event.target.value)}
        aria-invalid={Boolean(error) || undefined}
        className={cn(inputClass, "h-10 pr-8")}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldShell>
  )
}

/** Accessible switch built on a native checkbox (keyboard and screen-reader friendly). */
export function SwitchField({
  label,
  description,
  checked,
  onCheckedChange,
  disabled,
  error,
}: {
  label: string
  description?: React.ReactNode
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
  error?: string
}) {
  const id = React.useId()
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={id} className="text-[13px] font-semibold text-ink">
          {label}
        </label>
        {description && <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted-foreground">{description}</p>}
        {error && <p className="mt-1 text-[12.5px] font-medium text-destructive">{error}</p>}
      </div>
      <span className="relative inline-flex shrink-0">
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onCheckedChange(event.target.checked)}
          className="peer h-6 w-11 cursor-pointer appearance-none rounded-full bg-[#d5ddea] outline-none transition-colors checked:bg-primary focus-visible:ring-3 focus-visible:ring-primary/25 disabled:cursor-not-allowed disabled:opacity-50"
        />
        <span aria-hidden="true" className="pointer-events-none absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-5" />
      </span>
    </div>
  )
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-destructive/25 bg-destructive/[0.06] px-3.5 py-3 text-[13px] text-destructive">
      <AlertCircle aria-hidden="true" className="mt-px size-4 shrink-0" />
      <span>{message}</span>
    </div>
  )
}
