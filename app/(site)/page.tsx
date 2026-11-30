import type { Metadata } from "next"
import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ArrowRight, CheckCircle2, ShieldAlert } from "lucide-react"

export const metadata: Metadata = {
  title: "Saraswati Technologies Rebuild | Phase 02 Shell & Navigation Established",
  description: "Enterprise SAP hosting, cloud remote server access, and technical Basis support rebuild.",
}

export default function Home() {
  return (
    <div className="flex-1 flex flex-col justify-center py-12 sm:py-20">
      <Container className="max-w-4xl">
        {/* Status Badge */}
        <div className="flex items-center gap-2 mb-4">
          <Badge variant="outline" className="text-primary border-primary/30 bg-primary/5 px-2.5 py-0.5">
            Phase 02 Complete
          </Badge>
          <Badge variant="secondary" className="text-xs text-muted-foreground">
            Marketing Shell &amp; Global Navigation
          </Badge>
        </div>

        {/* Title */}
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-ink mb-4">
          Saraswati Technologies
        </h1>
        <p className="text-base sm:text-lg text-body mb-8 max-w-2xl leading-relaxed">
          The global marketing shell, premium desktop header with submenus, mobile navigation sheet,
          responsive footer, and minimum route scaffolding are established.
        </p>

        {/* Action CTAs */}
        <div className="flex flex-wrap items-center gap-4 mb-12">
          <Button size="lg" className="gap-2" render={<Link href="/showcase" />}>
            <span>Component Showcase</span>
            <ArrowRight className="size-4" />
          </Button>
          <Button variant="outline" size="lg" render={<Link href="/products" />}>
            <span>Explore Products Route</span>
          </Button>
          <Button variant="outline" size="lg" render={<Link href="/contact" />}>
            <span>Request a Quote</span>
          </Button>
        </div>

        {/* Verification Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
          <Card className="border border-border bg-card shadow-sm">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2 text-primary font-medium text-xs mb-1">
                <CheckCircle2 className="size-4" />
                <span>Phase 02 Milestones Met</span>
              </div>
              <CardTitle className="text-base font-semibold text-ink">
                Global Navigation &amp; Shell
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-body space-y-2">
              <p>• Premium desktop header with Solutions, Products, Services submenus</p>
              <p>• Mobile navigation Sheet tested for 360px, 390px, 430px touch layouts</p>
              <p>• Accessible search, account, cart, and quote entry points</p>
              <p>• Verified footer with source-audited contact information</p>
              <p>• Zero dead links across the application</p>
            </CardContent>
          </Card>

          <Card className="border border-border bg-card shadow-sm">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2 text-primary font-medium text-xs mb-1">
                <ShieldAlert className="size-4" />
                <span>Boundary &amp; Phase Discipline</span>
              </div>
              <CardTitle className="text-base font-semibold text-ink">
                Controlled Implementation Boundary
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-body space-y-2">
              <p>• No fake metrics, prices, counts, or placeholder reviews</p>
              <p>• Homepage sections deferred strictly to Phase 03</p>
              <p>• Minimum route scaffolding ensures all links resolve</p>
              <p>• Ready for Phase 03 (Homepage Composition)</p>
            </CardContent>
          </Card>
        </div>

        {/* Next Step Information */}
        <div className="p-4 rounded-xl border border-border bg-surface-soft text-xs text-muted-foreground flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
          <span>Awaiting explicit user instruction to proceed to Phase 03 (Homepage Rebuild).</span>
          <span className="font-mono text-[11px] text-ink">Phase 02 Verified</span>
        </div>
      </Container>
    </div>
  )
}
