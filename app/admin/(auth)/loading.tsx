/** Instant fallback while a sign-in/recovery screen loads its request-time data. */
export default function AuthLoading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="animate-pulse space-y-4">
      <div className="h-3 w-36 rounded bg-[#e3e8f2]" />
      <div className="h-8 w-48 rounded-lg bg-[#e3e8f2]" />
      <div className="h-4 w-72 max-w-full rounded bg-[#eceff5]" />
      <div className="mt-6 space-y-3">
        <div className="h-11 rounded-lg border border-[#e3e8f2] bg-white" />
        <div className="h-11 rounded-lg border border-[#e3e8f2] bg-white" />
        <div className="h-11 rounded-lg bg-primary/25" />
      </div>
    </div>
  )
}
