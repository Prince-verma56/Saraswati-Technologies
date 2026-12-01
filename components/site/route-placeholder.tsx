import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { ArrowLeft, ArrowRight, Construction } from "lucide-react"

interface RoutePlaceholderProps {
  title: string
  badge?: string
  description: string
  targetPhase: string
  highlights?: string[]
}

/**
 * Clean, branded placeholder for routes scaffolded in Phase 02.
 * Resolves navigation links without implementing unverified full page features before their scheduled phases.
 */
export function RoutePlaceholder({
  title,
  badge = "Scaffolded Route",
  description,
  targetPhase,
  highlights = [],
}: RoutePlaceholderProps) {
  return (
    <div className="py-12 sm:py-20 bg-background min-h-[60vh] flex items-center">
      <Container className="max-w-3xl">
        {/* Breadcrumb back link */}
        <div className="mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-deep-blue transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            <span>Return to Home</span>
          </Link>
        </div>

        <Card className="border border-border bg-card shadow-sm overflow-hidden">
          <CardHeader className="bg-surface-soft/60 border-b border-border/70 pb-6">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <Badge variant="outline" className="text-primary border-primary/30 bg-primary/5 text-xs">
                {badge}
              </Badge>
              <Badge variant="secondary" className="text-xs text-muted-foreground">
                Scheduled for {targetPhase}
              </Badge>
            </div>
            <CardTitle className="text-2xl sm:text-3xl font-bold text-ink">
              {title}
            </CardTitle>
            <CardDescription className="text-sm text-body mt-2 leading-relaxed">
              {description}
            </CardDescription>
          </CardHeader>

          <CardContent className="p-6 space-y-6">
            {highlights.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                  Scope &amp; Architecture Roadmap
                </h4>
                <ul className="space-y-2 text-xs text-body">
                  {highlights.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-primary font-bold">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="p-4 rounded-xl bg-surface-soft border border-border text-xs text-muted-foreground flex items-start gap-3">
              <Construction className="size-4 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-ink">Phase Discipline Active</p>
                <p className="mt-0.5">
                  Route scaffolding ensures no dead links exist in the global navigation or footer. Complete
                  domain functionality will be introduced in accordance with the project implementation plan.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button size="sm" render={<Link href="/" />}>
                <span>Explore Home</span>
              </Button>
              <Button variant="outline" size="sm" className="gap-1.5" render={<Link href="/showcase" />}>
                <span>Component Showcase</span>
                <ArrowRight className="size-3.5" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </Container>
    </div>
  )
}
