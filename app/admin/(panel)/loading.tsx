export default function AdminLoading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="animate-pulse">
      <div className="mb-8 space-y-3">
        <div className="h-3 w-32 rounded bg-[#e3e8f2]" />
        <div className="h-7 w-64 rounded-lg bg-[#e3e8f2]" />
        <div className="h-4 w-96 max-w-full rounded bg-[#eceff5]" />
      </div>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="h-28 rounded-xl border border-[#e3e8f2] bg-white" />
        ))}
      </div>
      <div className="mt-6 h-80 rounded-xl border border-[#e3e8f2] bg-white" />
    </div>
  )
}
