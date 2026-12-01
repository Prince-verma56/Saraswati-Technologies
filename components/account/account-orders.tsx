"use client"

import * as React from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Download,
  ArrowRight,
} from "lucide-react"

const MOCK_ORDERS = [
  {
    id: "ORD-9821",
    productTitle: "SAP S/4HANA 2025 (Fiori FAA)",
    deployment: "Cloud",
    tenure: "12 Months (Quarterly Invoiced)",
    status: "Active & Provisioned",
    statusVariant: "active",
    date: "15 Jan 2026",
    invoiceId: "INV-2026-081",
  },
  {
    id: "ORD-8712",
    productTitle: "SAP ECC 6.0 EHP8 IDES Dedicated Rack",
    deployment: "On-Premises",
    tenure: "6 Months",
    status: "Completed",
    statusVariant: "completed",
    date: "10 Jul 2025",
    invoiceId: "INV-2025-419",
  },
  {
    id: "ORD-7640",
    productTitle: "SAP HANA In-Memory Database Sizing Lab",
    deployment: "Cloud",
    tenure: "3 Months",
    status: "Completed",
    statusVariant: "completed",
    date: "02 Mar 2025",
    invoiceId: "INV-2025-188",
  },
]

export function AccountOrders() {
  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-ink">
            Provisioning & Orders History
          </h3>
          <p className="text-xs text-muted-foreground">
            Review provisioned systems, contract durations, and download official GST proforma invoices.
          </p>
        </div>
        <Button
          size="sm"
          className="text-xs font-semibold gap-1.5"
          render={<Link href="/products" />}
        >
          <span>Request New System</span>
          <ArrowRight className="size-3.5" />
        </Button>
      </div>

      <div className="rounded-3xl border border-border/80 bg-white shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-surface border-b border-border/80">
                <th className="py-3.5 px-5 font-bold text-ink">Order Ref</th>
                <th className="py-3.5 px-5 font-bold text-ink">SAP System / Tier</th>
                <th className="py-3.5 px-5 font-bold text-ink">Deployment</th>
                <th className="py-3.5 px-5 font-bold text-ink">Duration</th>
                <th className="py-3.5 px-5 font-bold text-ink">Status</th>
                <th className="py-3.5 px-5 font-bold text-ink text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {MOCK_ORDERS.map((ord) => (
                <tr key={ord.id} className="hover:bg-surface-soft/50 transition-colors">
                  <td className="py-4 px-5 font-mono font-bold text-ink">
                    {ord.id}
                    <span className="block text-[10px] text-muted-foreground font-sans">
                      {ord.date}
                    </span>
                  </td>
                  <td className="py-4 px-5">
                    <span className="font-bold text-ink block">{ord.productTitle}</span>
                    <span className="text-[10px] text-muted-foreground">
                      Invoice Ref: {ord.invoiceId} (18% GST Applicable)
                    </span>
                  </td>
                  <td className="py-4 px-5 text-muted-foreground">
                    <span className="bg-surface px-2 py-0.5 rounded-full border border-border/70 text-[10px] font-semibold text-ink">
                      {ord.deployment}
                    </span>
                  </td>
                  <td className="py-4 px-5 text-muted-foreground">
                    {ord.tenure}
                  </td>
                  <td className="py-4 px-5">
                    {ord.statusVariant === "active" ? (
                      <Badge className="bg-emerald-600 text-white text-[10px] font-semibold">
                        {ord.status}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] font-medium text-muted-foreground">
                        {ord.status}
                      </Badge>
                    )}
                  </td>
                  <td className="py-4 px-5 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-xs h-8 gap-1.5"
                      onClick={() =>
                        alert(
                          `Demo Mode: Proforma invoice ${ord.invoiceId} PDF download simulation.`
                        )
                      }
                    >
                      <Download className="size-3 text-primary" />
                      <span>Invoice</span>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
