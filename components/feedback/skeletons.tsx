import { Container } from "@/components/layout/container"
import { Skeleton } from "@/components/ui/skeleton"

/** Placeholder shaped like the compact product card (brand mark, render, text rows). */
function ProductCardSkeleton() {
  return (
    <div className="flex flex-col rounded-[1.25rem] border border-[#dfe7f6] bg-white/80 p-4">
      <div className="flex items-start justify-between">
        <div className="space-y-2.5 pt-0.5">
          <Skeleton className="h-[18px] w-10 rounded-md" />
          <Skeleton className="h-2.5 w-14 rounded-full" />
        </div>
        <Skeleton className="h-[4.5rem] w-[6.5rem] rounded-2xl bg-brand-mist" />
      </div>
      <Skeleton className="mt-2.5 h-4 w-2/3 rounded-md" />
      <div className="mt-2.5 flex items-center gap-2.5">
        <div className="flex-1 space-y-1.5">
          <Skeleton className="h-3 w-full rounded-md" />
          <Skeleton className="h-3 w-4/5 rounded-md" />
        </div>
        <Skeleton className="size-8 rounded-full" />
      </div>
    </div>
  )
}

function MastheadSkeleton() {
  return (
    <div className="max-w-2xl space-y-4">
      <Skeleton className="h-3 w-36 rounded-full" />
      <Skeleton className="h-12 w-[min(36rem,90%)] rounded-xl" />
      <Skeleton className="h-12 w-[min(26rem,70%)] rounded-xl" />
      <Skeleton className="h-4 w-[min(30rem,85%)] rounded-md" />
    </div>
  )
}

export function CatalogueSkeleton() {
  return (
    <div className="section-y-tight" role="status" aria-label="Loading the SAP catalogue">
      <Container>
        <MastheadSkeleton />
        <div className="mt-12 grid gap-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <Skeleton className="hidden h-[26rem] rounded-[1.5rem] lg:block" />
          <div>
            <Skeleton className="h-14 rounded-2xl" />
            <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {Array.from({ length: 8 }, (_, index) => (
                <ProductCardSkeleton key={index} />
              ))}
            </div>
          </div>
        </div>
      </Container>
    </div>
  )
}

export function ProductDetailSkeleton() {
  return (
    <div className="section-y-tight" role="status" aria-label="Loading product details">
      <Container>
        <Skeleton className="h-3 w-64 rounded-full" />
        <div className="mt-8 grid gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <Skeleton className="h-10 w-2/3 rounded-xl" />
            <Skeleton className="h-4 w-1/2 rounded-md" />
            <Skeleton className="aspect-[16/11] rounded-[2rem]" />
          </div>
          <div className="space-y-4 lg:col-span-5">
            <Skeleton className="h-[30rem] rounded-[1.75rem]" />
          </div>
        </div>
      </Container>
    </div>
  )
}

export function DocumentSkeleton() {
  return (
    <div className="section-y-tight" role="status" aria-label="Loading document">
      <Container>
        <div className="grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <Skeleton className="hidden h-80 rounded-2xl lg:block" />
          <div className="space-y-4">
            <Skeleton className="h-10 w-2/3 rounded-xl" />
            {Array.from({ length: 8 }, (_, index) => (
              <Skeleton key={index} className="h-4 rounded-md" style={{ width: `${92 - (index % 3) * 12}%` }} />
            ))}
          </div>
        </div>
      </Container>
    </div>
  )
}

export function PanelSkeleton({ label }: { label: string }) {
  return (
    <div className="section-y-tight" role="status" aria-label={label}>
      <Container>
        <Skeleton className="h-10 w-72 rounded-xl" />
        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-64 rounded-[1.75rem] lg:col-span-2" />
          <Skeleton className="h-64 rounded-[1.75rem]" />
        </div>
      </Container>
    </div>
  )
}
