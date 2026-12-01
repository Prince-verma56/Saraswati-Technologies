"use client"

import * as React from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Download,
  Phone,
  RefreshCw,
  ArrowRight,
  ExternalLink,
} from "lucide-react"

export function AccountOverview() {
  return (
    <div className="space-y-6 text-left">
      {/* Client Profile Header Card */}
      <div className="p-6 sm:p-7 rounded-3xl bg-white border border-border/80 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="size-14 rounded-2xl bg-primary/10 text-primary font-extrabold text-lg flex items-center justify-center">
            SM
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-ink">Sun Metallics Enterprise Lab</h2>
              <Badge className="bg-emerald-600 text-white text-[10px] font-semibold gap-1">
                <span className="size-1.5 rounded-full bg-white animate-pulse" />
                Active Account
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Account ID: <span className="font-mono font-semibold text-ink">ST-ORG-84920</span> • Client Tier: Enterprise Dedicated
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="text-xs font-semibold gap-1.5"
            render={<Link href="/contact" />}
          >
            <Phone className="size-3.5 text-primary" />
            <span>NOC Escalation</span>
          </Button>
          <Button
            size="sm"
            className="text-xs font-semibold gap-1.5"
            render={<Link href="/products" />}
          >
            <span>Deploy System</span>
            <ArrowRight className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Active Server Credentials & Gateway Status Card */}
      <div className="p-6 sm:p-7 rounded-3xl bg-white border border-border/80 shadow-2xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
          <div className="space-y-0.5">
            <span className="text-[11px] font-bold text-primary uppercase tracking-widest">
              Live Infrastructure Environment
            </span>
            <h3 className="text-base font-bold text-ink">
              SAP S/4HANA 2025 (Fiori FAA) — Dedicated Cloud Instance
            </h3>
          </div>
          <Badge
            variant="outline"
            className="border-emerald-500/30 bg-emerald-50 text-emerald-700 text-xs font-medium"
          >
            Online • Ping: 32ms
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-3.5 rounded-2xl bg-surface border border-border/70 space-y-1">
            <span className="text-[11px] font-semibold text-muted-foreground block">
              Host / Gateway URL
            </span>
            <p className="font-mono font-bold text-ink truncate">
              gateway-01.saraswati.tech
            </p>
            <span className="text-[10px] text-muted-foreground">SSL Port 3200 (Encrypted)</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-surface border border-border/70 space-y-1">
            <span className="text-[11px] font-semibold text-muted-foreground block">
              System ID (SID)
            </span>
            <p className="font-mono font-bold text-ink">S4H • Instance 00</p>
            <span className="text-[10px] text-muted-foreground">Client: 100 (IDES Best Practice)</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-surface border border-border/70 space-y-1">
            <span className="text-[11px] font-semibold text-muted-foreground block">
              HANA Database
            </span>
            <p className="font-mono font-bold text-ink">v2.0 SPS07</p>
            <span className="text-[10px] text-emerald-600 font-semibold">Memory: 64 GB / 256 GB</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-surface border border-border/70 space-y-1">
            <span className="text-[11px] font-semibold text-muted-foreground block">
              Next Scheduled Renewal
            </span>
            <p className="font-bold text-ink">15 March 2027</p>
            <span className="text-[10px] text-muted-foreground">Quarterly Review</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-2 flex flex-wrap items-center gap-3">
          <Button
            size="sm"
            variant="outline"
            className="text-xs font-semibold gap-1.5"
            onClick={() => alert("Demo Mode: SAP GUI Connection File (.sap) download simulation.")}
          >
            <Download className="size-3.5 text-primary" />
            <span>Download SAP GUI Shortcut (.sap)</span>
          </Button>

          <Button
            size="sm"
            variant="outline"
            className="text-xs font-semibold gap-1.5"
            onClick={() => alert("Demo Mode: Fiori Launchpad URL would launch authenticated session.")}
          >
            <ExternalLink className="size-3.5 text-primary" />
            <span>Open Fiori Launchpad</span>
          </Button>

          <Button
            size="sm"
            variant="outline"
            className="text-xs font-semibold gap-1.5"
            onClick={() => alert("Demo Mode: Backup restoration drill requested. NOC team notified.")}
          >
            <RefreshCw className="size-3.5 text-muted-foreground" />
            <span>Request Landscape Refresh</span>
          </Button>
        </div>
      </div>

      {/* Recent Telemetry & Provisioning Activity */}
      <div className="p-6 sm:p-7 rounded-3xl bg-white border border-border/80 shadow-2xs space-y-4">
        <h4 className="text-sm font-bold text-ink">
          Recent NOC Telemetry & Maintenance Log
        </h4>

        <div className="divide-y divide-border/60 text-xs">
          <div className="py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="size-2 rounded-full bg-emerald-500" />
              <div>
                <p className="font-bold text-ink">Daily SAP HANA Snapshot Verification</p>
                <p className="text-[11px] text-muted-foreground">Snapshot successful; encrypted replica dispatched to secondary offsite pool.</p>
              </div>
            </div>
            <span className="text-[11px] text-muted-foreground font-mono">Today, 04:00 AM</span>
          </div>

          <div className="py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="size-2 rounded-full bg-blue-500" />
              <div>
                <p className="font-bold text-ink">Support Package Stack (SPS) Security Review</p>
                <p className="text-[11px] text-muted-foreground">Kernel rolling check passed; zero unhandled lock deadlocks.</p>
              </div>
            </div>
            <span className="text-[11px] text-muted-foreground font-mono">Yesterday, 11:30 PM</span>
          </div>

          <div className="py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="size-2 rounded-full bg-emerald-500" />
              <div>
                <p className="font-bold text-ink">SSL Gateway Certificate Auto-Renewal</p>
                <p className="text-[11px] text-muted-foreground">Encrypted tunnel certificate extended for 365 days.</p>
              </div>
            </div>
            <span className="text-[11px] text-muted-foreground font-mono">3 days ago</span>
          </div>
        </div>
      </div>
    </div>
  )
}
