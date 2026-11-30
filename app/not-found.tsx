import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { Search, Home } from "lucide-react"

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center py-20 bg-background text-foreground">
      <Container className="max-w-xl text-center">
        <span className="text-xs font-mono font-bold tracking-widest text-primary uppercase bg-primary/10 px-3 py-1 rounded-full">
          404 Not Found
        </span>
        <h1 className="text-3xl sm:text-5xl font-bold text-ink tracking-tight mt-4 mb-3">
          Page Not Located
        </h1>
        <p className="text-sm sm:text-base text-body leading-relaxed mb-8">
          The requested SAP resource, legacy URL, or route does not exist or may have been consolidated
          into our new architecture.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button render={<Link href="/" className="gap-2" />}>
            <Home className="size-4" />
            <span>Return to Homepage</span>
          </Button>
          <Button variant="outline" render={<Link href="/products" className="gap-2" />}>
            <Search className="size-4" />
            <span>Browse SAP Catalogue</span>
          </Button>
        </div>

        <div className="mt-12 p-4 rounded-xl border border-border bg-surface-soft text-xs text-muted-foreground text-left">
          <p className="font-semibold text-ink mb-1">Looking for legacy pages?</p>
          <p>
            Legacy category links and product IDs are preserved in our route resolver. Use our search tool
            or return to the products directory.
          </p>
        </div>
      </Container>
    </div>
  )
}
