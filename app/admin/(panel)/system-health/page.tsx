import type { Metadata } from "next"
import { Activity, Database, Gauge, Layers, Server } from "lucide-react"
import { AccessDenied, Badge, PageHeader, Panel, SectionLabel, type Tone } from "@/components/admin/ui/primitives"
import { formatDateTime } from "@/lib/admin/format"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { DEPLOYMENT_LABELS, deploymentEnvironment } from "@/lib/server/env"
import { formatBytes, formatDuration, getSystemHealth } from "@/lib/server/services/system-health"
import { getSystemStatus } from "@/lib/server/services/system-status"
import { cn } from "@/lib/utils"

/** Per-request admin page: measurements are taken when the page is opened. */
export const instant = false

export const metadata: Metadata = { title: "System health" }

const STATE_TONE: Record<string, Tone> = { ok: "green", warning: "amber", error: "red", off: "neutral" }
const STATE_DOT: Record<string, string> = {
  ok: "bg-emerald-500",
  warning: "bg-amber-500",
  error: "bg-destructive",
  off: "bg-[#c3ccdb]",
}

/** A measured figure, or an honest gap where the measurement could not be taken. */
function Figure({ label, value, hint, wide = false }: { label: string; value: string | null; hint?: string; wide?: boolean }) {
  return (
    <div className={cn("rounded-xl border border-[#e4e9f2] bg-[#fbfcfe] px-4 py-3", wide && "sm:col-span-2")}>
      <dt className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#8f9ab0]">{label}</dt>
      <dd className={cn("mt-1 text-[15px] font-semibold tabular-nums", value === null ? "text-muted-foreground" : "text-ink")}>
        {value ?? "Unavailable"}
      </dd>
      {hint && <dd className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground">{hint}</dd>}
    </div>
  )
}

export default async function SystemHealthPage() {
  const admin = await requireAdminPage()
  if (!can(admin, "infrastructure.view")) return <AccessDenied what="infrastructure health" />

  const health = await getSystemHealth(await getSystemStatus())
  const { database, cache, runtime, services } = health
  const deployment = deploymentEnvironment()

  const connectionLoad =
    database.connections !== null && database.maxConnections ? Math.round((database.connections / database.maxConnections) * 100) : null

  return (
    <>
      <PageHeader
        title="System health"
        description="Live measurements taken from this application's own PostgreSQL and Redis when the page loaded. Nothing here is read from the legacy hosting account."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Infrastructure" }, { label: "System health" }]}
        meta={
          <>
            {/* Which deployment these figures describe. A reading of "0 orders"
                means something very different on production than on a preview. */}
            <Badge tone={deployment === "production" ? "red" : deployment === "preview" ? "amber" : "blue"}>
              {DEPLOYMENT_LABELS[deployment]}
            </Badge>
            <Badge tone={database.reachable ? "green" : "red"}>{database.reachable ? "Database reachable" : "Database unreachable"}</Badge>
            <Badge tone={!cache.configured ? "neutral" : cache.reachable ? "green" : "amber"}>
              {!cache.configured ? "Cache not configured" : cache.reachable ? "Cache reachable" : "Cache unavailable"}
            </Badge>
            <span className="text-xs text-muted-foreground">Checked {formatDateTime(health.checkedAt)}</span>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-2">
        {/* PostgreSQL */}
        <Panel
          title={
            <span className="flex items-center gap-2">
              <Database aria-hidden="true" className="size-4 text-primary" /> PostgreSQL
            </span>
          }
          description={database.reachable ? "The application's source of truth." : undefined}
        >
          {database.reachable ? (
            <dl className="grid gap-3 sm:grid-cols-2">
              <Figure label="Version" value={database.version} />
              <Figure label="Query round-trip" value={database.latencyMs === null ? null : `${database.latencyMs} ms`} />
              <Figure label="Database size" value={formatBytes(database.sizeBytes)} />
              <Figure
                label="Connections"
                value={database.connections === null ? null : `${database.connections} of ${database.maxConnections ?? "?"}`}
                hint={connectionLoad === null ? undefined : `${connectionLoad}% of the server limit`}
              />
              <Figure
                label="Migrations applied"
                value={database.migrationsApplied === null ? null : String(database.migrationsApplied)}
                hint={database.migrationsApplied === null ? "The Drizzle ledger could not be read" : undefined}
                wide
              />
            </dl>
          ) : (
            <div role="alert" className="rounded-xl border border-destructive/25 bg-destructive/[0.06] px-4 py-3.5 text-[13px] text-destructive">
              Not reachable{database.error ? ` — ${database.error}` : "."} The public site is serving its built-in content.
            </div>
          )}
        </Panel>

        {/* Redis */}
        <Panel
          title={
            <span className="flex items-center gap-2">
              <Layers aria-hidden="true" className="size-4 text-primary" /> Redis cache
            </span>
          }
          description={cache.configured ? "Published content and rate limits." : undefined}
        >
          {!cache.configured ? (
            <p className="rounded-xl border border-[#e4e9f2] bg-[#fbfcfe] px-4 py-3.5 text-[13px] text-muted-foreground">
              Not configured. Reads and rate limits fall back to PostgreSQL, which works but is slower under load.
            </p>
          ) : cache.reachable ? (
            <dl className="grid gap-3 sm:grid-cols-2">
              <Figure label="Round-trip" value={cache.latencyMs === null ? null : `${cache.latencyMs} ms`} />
              <Figure label="Uptime" value={formatDuration(cache.uptimeSeconds)} />
              <Figure label="Memory in use" value={formatBytes(cache.memoryUsedBytes)} hint={`Peak ${formatBytes(cache.memoryPeakBytes) ?? "unknown"}`} />
              <Figure label="Keys in database" value={cache.keyCount === null ? null : String(cache.keyCount)} />
              <Figure
                label="Our cached entries"
                value={cache.cachedEntries === null ? null : String(cache.cachedEntries)}
                hint="Published content held under this application's key prefix"
                wide
              />
            </dl>
          ) : (
            <div role="alert" className="rounded-xl border border-[#fbe3b6] bg-[#fff6e6] px-4 py-3.5 text-[13px] text-[#9a5b00]">
              Unavailable{cache.error ? ` — ${cache.error}` : "."} Reads and rate limits are falling back to PostgreSQL.
            </div>
          )}
        </Panel>

        {/* Platform services */}
        <Panel
          title={
            <span className="flex items-center gap-2">
              <Server aria-hidden="true" className="size-4 text-primary" /> Platform services
            </span>
          }
          description="Checked when this page loaded."
        >
          <ul className="space-y-3">
            {services.map((item) => (
              <li key={item.label} className="flex items-start gap-3">
                <span aria-hidden="true" className={cn("mt-1.5 size-2 shrink-0 rounded-full", STATE_DOT[item.state])} />
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-ink">
                    {item.label}
                    <span className="sr-only"> — {item.state}</span>
                  </p>
                  <p className="text-[12.5px] leading-relaxed text-muted-foreground">{item.detail}</p>
                </div>
                <Badge tone={STATE_TONE[item.state] ?? "neutral"} dot={false} className="ml-auto shrink-0">
                  {item.state}
                </Badge>
              </li>
            ))}
          </ul>
        </Panel>

        {/* Runtime */}
        <Panel
          title={
            <span className="flex items-center gap-2">
              <Gauge aria-hidden="true" className="size-4 text-primary" /> Runtime
            </span>
          }
          description="Configuration of the instance serving this request. No secrets are shown."
        >
          <dl className="grid gap-3 sm:grid-cols-2">
            {runtime.map((metric) => (
              <Figure key={metric.label} label={metric.label} value={metric.value} hint={metric.hint} />
            ))}
          </dl>
        </Panel>

        {/* Storage and migrations */}
        <Panel
          title={
            <span className="flex items-center gap-2">
              <Activity aria-hidden="true" className="size-4 text-primary" /> Storage &amp; migrations
            </span>
          }
          className="xl:col-span-2"
        >
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <SectionLabel as="h3">Largest tables</SectionLabel>
              {database.largestTables.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {database.largestTables.map((table) => (
                    <li key={table.name} className="flex items-baseline justify-between gap-3 border-b border-[#edf1f7] pb-2 last:border-0">
                      <span className="truncate font-mono text-[12.5px] text-ink">{table.name}</span>
                      <span className="shrink-0 text-[12.5px] font-semibold tabular-nums text-muted-foreground">{formatBytes(table.bytes)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-[12.5px] text-muted-foreground">
                  Table sizes are unavailable — the database role cannot read size introspection.
                </p>
              )}
            </div>

            <div>
              <SectionLabel as="h3">Recent migrations</SectionLabel>
              {database.recentMigrations.length > 0 ? (
                <ol className="mt-3 space-y-2">
                  {database.recentMigrations.map((migration) => (
                    <li key={migration.name} className="flex items-baseline justify-between gap-3 border-b border-[#edf1f7] pb-2 last:border-0">
                      <span className="truncate font-mono text-[12.5px] text-ink">{migration.name}</span>
                      <span className="shrink-0 text-[12.5px] tabular-nums text-muted-foreground">{formatDateTime(migration.appliedAt)}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-3 text-[12.5px] text-muted-foreground">The Drizzle migration ledger could not be read.</p>
              )}
            </div>
          </div>
        </Panel>
      </div>
    </>
  )
}
