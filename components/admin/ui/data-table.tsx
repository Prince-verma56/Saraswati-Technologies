import Link from "next/link"
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react"
import type * as React from "react"
import { cn } from "@/lib/utils"
import { surface } from "./primitives"

type SearchParams = Record<string, string | string[] | undefined>

/** Builds a list URL from the current params with overrides (null removes a key). */
export function listHref(pathname: string, params: SearchParams, overrides: Record<string, string | number | null | undefined>): string {
  const next = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    const single = Array.isArray(value) ? value[0] : value
    if (single !== undefined && single !== "") next.set(key, single)
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (value === null || value === undefined || value === "") next.delete(key)
    else next.set(key, String(value))
  }
  const query = next.toString()
  return query ? `${pathname}?${query}` : pathname
}

/**
 * Responsive list container: a refined table from lg, card rows below. The
 * switch happens at lg (not md) because wide tables squeezed into tablet
 * portrait become unreadable and force horizontal page scrolling.
 */
export function DataTable({ children, mobile, footer, toolbar, empty }: { children: React.ReactNode; mobile?: React.ReactNode; footer?: React.ReactNode; toolbar?: React.ReactNode; empty?: React.ReactNode }) {
  return (
    <div className={cn(surface, "overflow-hidden")}>
      {toolbar && <div className="border-b border-[#edf1f7] p-3 sm:p-4">{toolbar}</div>}
      {empty ? (
        empty
      ) : (
        <>
          <div className={cn("overflow-x-auto", mobile && "hidden lg:block")}>
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">{children}</table>
          </div>
          {mobile && <div className="divide-y divide-[#edf1f7] lg:hidden">{mobile}</div>}
        </>
      )}
      {footer && <div className="border-t border-[#edf1f7] px-4 py-3">{footer}</div>}
    </div>
  )
}

export function Th({ children, className, align = "left" }: { children?: React.ReactNode; className?: string; align?: "left" | "right" }) {
  return (
    <th
      scope="col"
      className={cn(
        "h-10 whitespace-nowrap border-b border-[#edf1f7] bg-[#f8fafd] px-4 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6a7590]",
        align === "right" && "text-right",
        className
      )}
    >
      {children}
    </th>
  )
}

export function SortTh({ label, sortKey, current, pathname, params, defaultDirection = "asc" }: { label: string; sortKey: string; current?: string; pathname: string; params: SearchParams; defaultDirection?: "asc" | "desc" }) {
  const active = current === sortKey || current === `-${sortKey}`
  const descending = current === `-${sortKey}`
  const next = active ? (descending ? sortKey : `-${sortKey}`) : defaultDirection === "desc" ? `-${sortKey}` : sortKey
  const Icon = !active ? ArrowUpDown : descending ? ArrowDown : ArrowUp
  return (
    <Th>
      <Link
        href={listHref(pathname, params, { sort: next, page: null })}
        aria-label={`Sort by ${label}`}
        className={cn("inline-flex items-center gap-1 rounded transition-colors hover:text-ink", active && "text-ink")}
      >
        {label}
        <Icon aria-hidden="true" className="size-3" />
      </Link>
    </Th>
  )
}

export function Tr({ children, className }: { children: React.ReactNode; className?: string }) {
  return <tr className={cn("border-b border-[#f0f3f8] transition-colors last:border-b-0 hover:bg-[#f8faff]", className)}>{children}</tr>
}

export function Td({ children, className, align = "left" }: { children?: React.ReactNode; className?: string; align?: "left" | "right" }) {
  return <td className={cn("px-4 py-3 align-middle text-[13.5px] text-body", align === "right" && "text-right", className)}>{children}</td>
}

/** Card row for small screens. */
export function MobileRow({ href, title, subtitle, meta, badge }: { href?: string; title: React.ReactNode; subtitle?: React.ReactNode; meta?: React.ReactNode; badge?: React.ReactNode }) {
  const body = (
    <>
      <div className="min-w-0">
        <p className="truncate text-[14.5px] font-semibold text-ink">{title}</p>
        {subtitle && <p className="mt-0.5 truncate text-[13px] text-muted-foreground">{subtitle}</p>}
        {meta && <p className="mt-1.5 text-xs text-muted-foreground">{meta}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {badge}
        {href && <ChevronRight aria-hidden="true" className="size-4 text-[#b4bfd4]" />}
      </div>
    </>
  )
  const className = "flex items-start justify-between gap-3 px-4 py-3.5"
  return href ? (
    <Link href={href} className={`${className} transition-colors active:bg-[#f3f6fc]`}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  )
}

export function Pagination({ page, pageSize, total, pathname, params }: { page: number; pageSize: number; total: number; pathname: string; params: SearchParams }) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  const link = (target: number, label: string, icon: React.ReactNode, disabled: boolean) =>
    disabled ? (
      <span aria-disabled="true" className="flex size-8 items-center justify-center rounded-lg border border-[#e3e8f2] text-[#c3ccdb]">
        {icon}
        <span className="sr-only">{label}</span>
      </span>
    ) : (
      <Link
        href={listHref(pathname, params, { page: target === 1 ? null : target })}
        className="flex size-8 items-center justify-center rounded-lg border border-[#e3e8f2] bg-white text-ink transition-colors hover:border-primary/40 hover:text-primary"
      >
        {icon}
        <span className="sr-only">{label}</span>
      </Link>
    )
  return (
    <div className="flex items-center justify-between gap-3 text-[13px] text-muted-foreground">
      <p aria-live="polite">
        {total === 0 ? "No results" : (
          <>
            Showing <span className="font-semibold text-ink">{from.toLocaleString("en-IN")}–{to.toLocaleString("en-IN")}</span> of{" "}
            <span className="font-semibold text-ink">{total.toLocaleString("en-IN")}</span>
          </>
        )}
      </p>
      <div className="flex items-center gap-2">
        <span className="hidden sm:inline">
          Page {page} of {pages}
        </span>
        {link(page - 1, "Previous page", <ChevronLeft className="size-4" />, page <= 1)}
        {link(page + 1, "Next page", <ChevronRight className="size-4" />, page >= pages)}
      </div>
    </div>
  )
}
