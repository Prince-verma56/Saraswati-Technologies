import { surface } from "@/components/admin/ui/primitives"
import { cn } from "@/lib/utils"

/**
 * Product list skeleton.
 *
 * The placeholder card matches the real one's geometry — a 160px artwork band
 * over a fixed body — so the layout does not jump when the data arrives.
 */
export default function ProductsLoading() {
  return (
    <div aria-busy="true" aria-label="Loading products">
      <div className="mb-6 space-y-3 sm:mb-7">
        <div className="h-3 w-40 animate-pulse rounded bg-[#e3e8f2]" />
        <div className="h-7 w-48 animate-pulse rounded-lg bg-[#e3e8f2]" />
        <div className="h-4 w-full max-w-xl animate-pulse rounded bg-[#eceff5]" />
        <div className="flex gap-2 pt-1">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="h-5 w-24 animate-pulse rounded-full bg-[#eceff5]" />
          ))}
        </div>
      </div>

      <div className={cn(surface, "overflow-hidden")}>
        <div className="flex flex-col gap-2.5 border-b border-[#edf1f7] px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="h-9 w-full animate-pulse rounded-lg bg-[#eef2f8] lg:max-w-xs" />
          <div className="flex flex-wrap gap-2">
            {[0, 1, 2, 3, 4, 5].map((index) => (
              <div key={index} className="h-9 w-28 animate-pulse rounded-lg bg-[#eef2f8]" />
            ))}
          </div>
        </div>

        <ul className="grid grid-cols-1 gap-3.5 p-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <li key={index} className="overflow-hidden rounded-xl border border-[#e4e9f2] bg-white">
              <div className="h-40 animate-pulse border-b border-[#eef1f7] bg-[#f1f4fa]" />
              <div className="space-y-2 p-3.5">
                <div className="h-4 w-4/5 animate-pulse rounded bg-[#e8ecf4]" />
                <div className="h-3 w-3/5 animate-pulse rounded bg-[#eef1f7]" />
                <div className="h-3 w-2/5 animate-pulse rounded bg-[#eef1f7]" />
                <div className="flex items-end justify-between gap-2 border-t border-[#f0f3f8] pt-2.5">
                  <div className="space-y-1.5">
                    <div className="h-4 w-20 animate-pulse rounded bg-[#e8ecf4]" />
                    <div className="h-2.5 w-24 animate-pulse rounded bg-[#eef1f7]" />
                  </div>
                  <div className="h-2.5 w-14 animate-pulse rounded bg-[#eef1f7]" />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
