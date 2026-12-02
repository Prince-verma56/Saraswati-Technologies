import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { LineLink } from "@/components/ui/skiper-ui/skiper40"
import { ArrowLeft, ShieldAlert, LayoutDashboard } from "lucide-react"

export default function AdminPage() {
  return (
    <div className="min-h-screen bg-[#F0F4FC] py-16 flex items-center">
      <Container className="max-w-2xl">
        <div className="mb-6">
          <LineLink
            href="/"
            className="gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-deep-blue"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            <span>Return to Public Website</span>
          </LineLink>
        </div>

        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="bg-surface-soft border-b border-border pb-6">
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="destructive" className="text-xs">
                Admin Panel Prototype
              </Badge>
              <Badge variant="secondary" className="text-xs">
                Scheduled for Phase 07
              </Badge>
            </div>
            <CardTitle className="text-2xl font-bold text-ink flex items-center gap-2">
              <LayoutDashboard className="size-6 text-primary" />
              <span>Saraswati Management Workspace</span>
            </CardTitle>
            <CardDescription className="text-sm text-body mt-1">
              Dedicated administrative shell for catalogue management, quote requests, and order review.
            </CardDescription>
          </CardHeader>

          <CardContent className="p-6 space-y-4 text-xs text-body">
            <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive flex items-start gap-3">
              <ShieldAlert className="size-5 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">Security Boundary Notice</p>
                <p>
                  This is a frontend route placeholder. No client-side login or mock credentials provide actual security.
                  Real authentication, database persistence, and RBAC authorization are deferred to the backend programme.
                </p>
              </div>
            </div>

            <p className="text-muted-foreground">
              Planned modules in Phase 07: Product CRUD UI, Category management, Order timeline review, Customer directory,
              and Quote request status management.
            </p>

            <div className="pt-2">
              <Button size="sm" render={<Link href="/" />}>
                <span>Return to Marketing Site</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </Container>
    </div>
  )
}
