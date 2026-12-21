import { AlertTriangle, CheckCircle2, Eye, ExternalLink, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { Pagination } from '../components/common/Pagination';
import { TableSkeleton } from '../components/common/Skeleton';
import { ExceptionTypeBadge } from '../components/common/StatusBadge';
import { useToast } from '../hooks/useToast';
import { validationApi } from '../services/api';
import { extractApiError, formatCurrency, formatDateTime } from '../utils/formatters';

const CATEGORIES = [
  { key: '', label: 'All Categories' },
  { key: 'potential_duplicate', label: 'Potential Duplicate' },
  { key: 'missing_information', label: 'Missing Information' },
  { key: 'incorrect_total', label: 'Incorrect Total' },
  { key: 'low_confidence', label: 'Low Confidence' },
  { key: 'invalid_dates', label: 'Invalid Dates' },
];

export function ExceptionsPage() {
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [exceptions, setExceptions] = useState([]);
  const [counts, setCounts] = useState({});
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [category, setCategory] = useState(searchParams.get('exception_type') || '');
  const [resolvedFilter, setResolvedFilter] = useState('false');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [resolvingId, setResolvingId] = useState(null);

  const loadExceptions = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, page_size: 15 };
      if (category) params.exception_type = category;
      if (resolvedFilter) params.resolved = resolvedFilter;
      if (search.trim()) params.search = search.trim();

      const res = await validationApi.listExceptions(params);
      setExceptions(res.data.results || []);
      setTotalCount(res.data.count || 0);
      setCounts(res.data.summary_counts || {});
    } catch (err) {
      toast.error('Failed to load exceptions', extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [page, category, resolvedFilter, search, toast]);

  useEffect(() => {
    const t = setTimeout(loadExceptions, 150);
    return () => clearTimeout(t);
  }, [loadExceptions]);

  const handleResolve = async (exc) => {
    setResolvingId(exc.id);
    try {
      await validationApi.resolveException(
        exc.id,
        'Verified against original document in Exceptions queue.'
      );
      toast.success('Exception resolved', 'Invoice status recalculated.');
      await loadExceptions();
    } catch (err) {
      toast.error('Resolution failed', extractApiError(err));
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <p className="text-sm text-[#64748B]">
        Inspect potential duplicates, missing required fields, mathematical mismatches, blurry low-confidence
        scans, and inconsistent dates before payment approval.
      </p>

      {/* Category Filter Pills with Open Counts */}
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => {
          const active = category === cat.key;
          const badgeCount =
            cat.key === '' ? counts.total_open : counts[cat.key];
          return (
            <button
              key={cat.key || 'all'}
              type="button"
              onClick={() => {
                setCategory(cat.key);
                setPage(1);
              }}
              className={`inline-flex min-h-9 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? 'border-[#4F46E5] bg-indigo-50 text-[#4F46E5]'
                  : 'border-[#E5E7EB] bg-white text-[#64748B] hover:text-[#111827]'
              }`}
            >
              <span>{cat.label}</span>
              {badgeCount !== undefined && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                    active ? 'bg-[#4F46E5] text-white' : 'bg-slate-100 text-[#111827]'
                  }`}
                >
                  {badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Search & Open/Resolved Filter */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E5E7EB] bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search exception reason, vendor, or invoice #..."
            className="h-9.5 w-full rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] pr-3 pl-9 text-sm focus:border-[#4F46E5] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          aria-label="Resolution status"
          value={resolvedFilter}
          onChange={(e) => {
            setResolvedFilter(e.target.value);
            setPage(1);
          }}
          className="h-9.5 rounded-lg border border-[#E5E7EB] bg-white px-3 text-xs font-medium text-[#111827]"
        >
          <option value="false">Unresolved Only</option>
          <option value="true">Resolved History</option>
          <option value="">All Exceptions</option>
        </select>
      </div>

      {loading ? (
        <TableSkeleton rows={5} cols={5} />
      ) : exceptions.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="No exceptions matching filter"
          description="All detected validation checks in this category are resolved or none have been flagged."
        />
      ) : (
        <div className="space-y-3">
          {exceptions.map((exc) => (
            <div
              key={exc.id}
              className="rounded-xl border border-[#E5E7EB] bg-white p-4 transition hover:border-slate-300"
            >
              <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <ExceptionTypeBadge type={exc.exception_type} />
                    <span className="text-sm font-semibold text-[#111827] tabular-nums">
                      {exc.invoice_number || exc.invoice_filename}
                    </span>
                    <span className="text-xs text-[#64748B]">· {exc.vendor_name}</span>
                    {exc.invoice_grand_total !== null && (
                      <span className="text-xs font-medium text-[#111827] tabular-nums">
                        · {formatCurrency(exc.invoice_grand_total, exc.invoice_currency)}
                      </span>
                    )}
                    {exc.is_resolved && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-[#16A34A]">
                        <CheckCircle2 className="h-3 w-3" />
                        Resolved
                      </span>
                    )}
                  </div>

                  <p className="text-sm leading-relaxed text-[#111827]">{exc.reason}</p>

                  {exc.related_invoice_summary && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50/40 px-3 py-2 text-xs">
                      <span className="text-[#111827]">
                        <strong>Matched Record:</strong>{' '}
                        {exc.related_invoice_summary.invoice_number ||
                          `#${exc.related_invoice_summary.id}`}{' '}
                        ({exc.related_invoice_summary.vendor_name}) —{' '}
                        {formatCurrency(
                          exc.related_invoice_summary.grand_total,
                          exc.related_invoice_summary.currency
                        )}
                      </span>
                      <Link
                        to={`/invoices/${exc.related_invoice_summary.id}/review`}
                        className="inline-flex items-center gap-1 font-semibold text-[#4F46E5] hover:underline"
                      >
                        Inspect Original
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>
                  )}

                  <p className="text-[11px] text-[#64748B]">
                    Detected {formatDateTime(exc.detected_at)}
                    {exc.is_resolved && exc.resolved_by_username
                      ? ` · Resolved by ${exc.resolved_by_username} (${exc.resolution_note})`
                      : ''}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Link
                    to={`/invoices/${exc.invoice}/review`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] hover:border-indigo-200 hover:text-[#4F46E5]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Review Document
                  </Link>
                  {!exc.is_resolved && (
                    <button
                      type="button"
                      disabled={resolvingId === exc.id}
                      onClick={() => handleResolve(exc)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#4F46E5] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#4338CA] disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {resolvingId === exc.id ? 'Resolving...' : 'Resolve'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
          <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
            <Pagination page={page} totalCount={totalCount} pageSize={15} onPageChange={setPage} />
          </div>
        </div>
      )}
    </div>
  );
}
