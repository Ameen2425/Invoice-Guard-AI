export function KpiSkeletonGrid({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="animate-pulse rounded-xl border border-[#E5E7EB] bg-white p-5">
          <div className="h-3.5 w-28 rounded bg-slate-200" />
          <div className="mt-3 h-8 w-20 rounded bg-slate-200" />
          <div className="mt-3 h-3 w-36 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 6, cols = 6 }) {
  return (
    <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
      <div className="border-b border-[#E5E7EB] bg-slate-50 px-4 py-3">
        <div className="h-4 w-48 animate-pulse rounded bg-slate-200" />
      </div>
      <div className="divide-y divide-[#E5E7EB]">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="grid grid-cols-2 gap-4 px-4 py-3.5 sm:grid-cols-4 lg:grid-cols-6">
            {Array.from({ length: cols }).map((__, c) => (
              <div key={c} className="h-4 animate-pulse rounded bg-slate-100" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CardSkeleton({ height = 'h-64' }) {
  return (
    <div className={`animate-pulse rounded-xl border border-[#E5E7EB] bg-white p-5 ${height}`}>
      <div className="h-4 w-40 rounded bg-slate-200" />
      <div className="mt-4 h-4/5 w-full rounded-lg bg-slate-100" />
    </div>
  );
}
