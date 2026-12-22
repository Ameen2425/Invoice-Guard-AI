import { ChevronLeft, ChevronRight } from 'lucide-react';

export function Pagination({ page, totalCount, pageSize = 20, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil((totalCount || 0) / pageSize));
  if (totalCount <= pageSize && page === 1) return null;

  const start = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(totalCount, page * pageSize);

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E6EAF0] bg-white px-4 py-3 sm:flex-row">
      <p className="text-xs text-[#667085] tabular-nums">
        Showing <span className="font-medium text-[#172B4D]">{start}</span> to{' '}
        <span className="font-medium text-[#172B4D]">{end}</span> of{' '}
        <span className="font-medium text-[#172B4D]">{totalCount}</span> records
      </p>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#E6EAF0] bg-white px-3 py-1.5 text-xs font-medium text-[#172B4D] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Previous
        </button>
        <span className="px-2 text-xs font-medium text-[#667085] tabular-nums">
          Page {page} of {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#E6EAF0] bg-white px-3 py-1.5 text-xs font-medium text-[#172B4D] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
