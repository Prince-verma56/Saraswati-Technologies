import { Container } from "@/components/layout/container"
import { Skeleton } from "@/components/ui/skeleton"

/** Placeholder shaped like a product card (arch stage + text rows). */
function ProductCardSkeleton() {
  return (
    <div className="flex flex-col rounded-[1.75rem] border border-[#d5e0f6] bg-brand-mist/70 p-5">
      <div className="flex justify-between">
        <Skeleton className="h-3 w-8 rounded-full" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <Skeleton className="mx-auto mt-4 aspect-[1/0.9] w-[82%] rounded-t-full rounded-b-2xl bg-white/80" />
      <Skeleton className="mt-5 h-3 w-24 rounded-full" />
      <Skeleton className="mt-2 h-5 w-3/4 rounded-md" />
      <Skeleton className="mt-2 h-3.5 w-full rounded-md" />
      <div className="mt-5 flex justify-between">
        <Skeleton className="h-9 w-28 rounded-full" />
        <Skeleton className="size-10 rounded-full" />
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
            <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, index) => (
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
