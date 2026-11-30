"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ChevronDown, Layers, Filter, Info, ShieldCheck } from "lucide-react"

export function OverlayDemo() {
  return (
    <div className="flex flex-wrap gap-4 items-center">
      {/* Dialog Demo */}
      <Dialog>
        <DialogTrigger render={<Button variant="outline" className="gap-2" />}>
          <Layers className="size-4 text-primary" />
          <span>Open Architecture Dialog</span>
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-2 mb-1">
              <ShieldCheck className="size-5 text-primary" />
              <DialogTitle className="text-lg font-semibold text-ink">
                SAP Architecture Boundary
              </DialogTitle>
            </div>
            <DialogDescription className="text-sm text-muted-foreground leading-relaxed">
              Charges are exclusively for technical basis support, remote server availability, and managed infrastructure. Licensing operates under strict compliance with SAP partner guidelines.
            </DialogDescription>
          </DialogHeader>
          <div className="p-3 bg-surface-soft rounded-lg border border-border text-xs text-body space-y-1">
            <p className="font-medium text-ink">Source-Verified Disclaimer:</p>
            <p>• Systems operate under SAP NCL license.</p>
            <p>• Technical support is limited to the Basis component.</p>
            <p>• No training materials or copyrighted software are sold or distributed.</p>
          </div>
          <DialogFooter className="sm:justify-end gap-2">
            <Button variant="outline" size="sm">
              Review Full Disclaimer
            </Button>
            <Button size="sm">Acknowledge</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Sheet Demo (Mobile Filters / Drawer) */}
      <Sheet>
        <SheetTrigger render={<Button variant="outline" className="gap-2" />}>
          <Filter className="size-4 text-accent" />
          <span>Open Filter Drawer (Sheet)</span>
        </SheetTrigger>
        <SheetContent side="right" className="w-[320px] sm:w-[400px]">
          <SheetHeader>
            <SheetTitle className="text-ink">Catalogue Filters</SheetTitle>
            <SheetDescription className="text-muted-foreground">
              Responsive drawer primitive for mobile discovery and filters.
            </SheetDescription>
          </SheetHeader>
          <div className="py-6 space-y-4">
            <div>
              <h4 className="text-xs font-semibold text-ink uppercase tracking-wider mb-2">
                Deployment Model
              </h4>
              <div className="flex flex-wrap gap-2">
                <Badge variant="default" className="cursor-pointer">All Deployments</Badge>
                <Badge variant="outline" className="cursor-pointer">Cloud Server (18)</Badge>
                <Badge variant="outline" className="cursor-pointer">On-Premises (34)</Badge>
              </div>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-ink uppercase tracking-wider mb-2">
                Billing Cycle
              </h4>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary" className="cursor-pointer">1 Month</Badge>
                <Badge variant="secondary" className="cursor-pointer">3 Months</Badge>
                <Badge variant="secondary" className="cursor-pointer">6 Months</Badge>
                <Badge variant="secondary" className="cursor-pointer">12 Months</Badge>
              </div>
            </div>
          </div>
          <div className="border-t border-border pt-4 flex gap-2">
            <Button className="w-full" size="sm">Apply Filters</Button>
            <Button variant="outline" size="sm">Reset</Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Dropdown Menu Demo */}
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" className="gap-1.5" />}>
          <span>Deployment Actions</span>
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuLabel>Deployments</DropdownMenuLabel>
          <DropdownMenuItem>SAP Cloud Servers</DropdownMenuItem>
          <DropdownMenuItem>SAP On-Premises Servers</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem>Request Architecture Call</DropdownMenuItem>
          <DropdownMenuItem className="text-primary font-medium">
            Download Tech Brief
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Tooltip Demo */}
      <Tooltip>
        <TooltipTrigger render={<Button variant="ghost" size="icon" className="text-muted-foreground" />}>
          <Info className="size-4" />
          <span className="sr-only">Support Scope Info</span>
        </TooltipTrigger>
        <TooltipContent side="top">
          <p className="text-xs">24x7x365 technical basis monitoring</p>
        </TooltipContent>
      </Tooltip>
    </div>
  )
}
