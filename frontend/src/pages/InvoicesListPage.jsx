import {
  ArrowDownUp,
  Download,
  Eye,
  FileText,
  Filter,
  Search,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { EmptyState } from '../components/common/EmptyState';
import { Pagination } from '../components/common/Pagination';
import { TableSkeleton } from '../components/common/Skeleton';
import { DemoBadge, InvoiceStatusBadge, ReviewStatusBadge } from '../components/common/StatusBadge';
import { useToast } from '../hooks/useToast';
import { invoicesApi } from '../services/api';
import { extractApiError, formatCurrency, formatDate } from '../utils/formatters';

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'ready_for_review', label: 'Ready for Review' },
  { value: 'needs_review', label: 'Needs Review' },
  { value: 'possible_duplicate', label: 'Possible Duplicate' },
  { value: 'reviewed', label: 'Reviewed' },
  { value: 'rejected', label: 'Rejected' },
];

export function InvoicesListPage({ pendingOnly = false }) {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [invoices, setInvoices] = useState([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [amountMin, setAmountMin] = useState('');
  const [amountMax, setAmountMax] = useState('');
  const [ordering, setOrdering] = useState('-created_at');
  const [page, setPage] = useState(1);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Sync URL query params if navigated from dashboard KPI or global search
  useEffect(() => {
    const urlSearch = searchParams.get('search') || '';
    const urlStatus = searchParams.get('status') || '';
    if (urlSearch !== search) setSearch(urlSearch);
    if (urlStatus !== statusFilter) setStatusFilter(urlStatus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page,
        page_size: 15,
        ordering,
      };
      if (pendingOnly) params.pending_only = 'true';
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;
      if (amountMin) params.amount_min = amountMin;
      if (amountMax) params.amount_max = amountMax;

      const res = await invoicesApi.list(params);
      setInvoices(res.data.results || []);
      setCount(res.data.count || 0);
    } catch (err) {
      toast.error('Failed to load invoices', extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [page, ordering, pendingOnly, search, statusFilter, dateFrom, dateTo, amountMin, amountMax, toast]);

  useEffect(() => {
    const timer = setTimeout(loadInvoices, 180);
    return () => clearTimeout(timer);
  }, [loadInvoices]);

  const toggleSort = (field) => {
    setPage(1);
    setOrdering((prev) => (prev === field ? `-${field}` : field));
  };

  const handleDownload = async (inv) => {
    try {
      const res = await invoicesApi.downloadBlob(inv.id);
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = inv.original_filename || `invoice-${inv.id}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error('Download failed', extractApiError(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await invoicesApi.remove(deleteTarget.id);
      toast.success('Invoice deleted', `${deleteTarget.invoice_number || deleteTarget.original_filename} removed.`);
      setDeleteTarget(null);
      await loadInvoices();
    } catch (err) {
      toast.error('Delete failed', extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('');
    setDateFrom('');
    setDateTo('');
    setAmountMin('');
    setAmountMax('');
    setPage(1);
    setSearchParams({});
  };

  const hasActiveFilters = Boolean(search || statusFilter || dateFrom || dateTo || amountMin || amountMax);

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-sm text-[#667085]">
          {pendingOnly
            ? 'Invoices awaiting human verification, exception resolution, or duplicate clearance.'
            : 'Search, filter, inspect, edit, download, and manage all ingested supplier invoices.'}
        </p>
        <Link
          to="/upload"
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#4169E1] px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-[#3558C8]"
        >
          <UploadCloud className="h-4 w-4" />
          Upload Invoice
        </Link>
      </div>

      {/* Search & Filter Bar */}
      <div className="rounded-xl border border-[#E6EAF0] bg-white p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by invoice #, vendor name, PO #, or filename..."
              className="h-10 w-full rounded-lg border border-[#E6EAF0] bg-[#F7F9FC] pr-3 pl-9 text-sm text-[#172B4D] placeholder:text-slate-400 focus:border-[#4169E1] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!pendingOnly && (
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="h-10 rounded-lg border border-[#E6EAF0] bg-white px-3 text-xs font-medium text-[#172B4D] focus:border-[#4169E1] focus:outline-none"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setShowFilters((s) => !s)}
              className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium ${
                showFilters || dateFrom || dateTo || amountMin || amountMax
                  ? 'border-[#4169E1] bg-[#EEF4FF] text-[#4169E1]'
                  : 'border-[#E6EAF0] bg-white text-[#172B4D] hover:bg-slate-50'
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              Date &amp; Amount Filters
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-10 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-[#667085] hover:text-[#172B4D]"
              >
                <X className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        {showFilters && (
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#E6EAF0] pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#667085]">Invoice Date From</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-xs focus:border-[#4169E1] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#667085]">Invoice Date To</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-xs focus:border-[#4169E1] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#667085]">Min Amount ($)</label>
              <input
                type="number"
                step="0.01"
                value={amountMin}
                onChange={(e) => {
                  setAmountMin(e.target.value);
                  setPage(1);
                }}
                placeholder="0.00"
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-xs tabular-nums focus:border-[#4169E1] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#667085]">Max Amount ($)</label>
              <input
                type="number"
                step="0.01"
                value={amountMax}
                onChange={(e) => {
                  setAmountMax(e.target.value);
                  setPage(1);
                }}
                placeholder="50000.00"
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-xs tabular-nums focus:border-[#4169E1] focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>

      {/* Results Table (Desktop/Tablet) + Cards (Mobile) */}
      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : invoices.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={hasActiveFilters ? 'No matching invoices found' : 'No invoices in this view'}
          description={
            hasActiveFilters
              ? 'Try clearing or broadening your search and filter criteria.'
              : pendingOnly
              ? 'Great news — there are currently no invoices pending human review.'
              : 'Upload supplier invoices to start automated extraction and validation.'
          }
          action={
            hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-lg border border-[#E6EAF0] bg-white px-4 py-2 text-xs font-semibold text-[#172B4D] hover:bg-slate-50"
              >
                Clear Filters
              </button>
            ) : (
              <Link
                to="/upload"
                className="inline-flex items-center gap-2 rounded-lg bg-[#4169E1] px-4 py-2 text-xs font-semibold text-white"
              >
                <UploadCloud className="h-4 w-4" />
                Upload Invoice
              </Link>
            )
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E6EAF0] bg-white">
          {/* Desktop & Tablet Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="min-w-full divide-y divide-[#E6EAF0] text-left text-sm">
              <thead className="bg-[#F7F9FC] text-xs font-medium text-[#667085]">
                <tr>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('invoice_number')}
                      className="inline-flex items-center gap-1 hover:text-[#172B4D]"
                    >
                      Invoice Number
                      <ArrowDownUp className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">Vendor</th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('invoice_date')}
                      className="inline-flex items-center gap-1 hover:text-[#172B4D]"
                    >
                      Invoice Date
                      <ArrowDownUp className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('due_date')}
                      className="inline-flex items-center gap-1 hover:text-[#172B4D]"
                    >
                      Due Date
                      <ArrowDownUp className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('grand_total')}
                      className="inline-flex items-center gap-1 hover:text-[#172B4D]"
                    >
                      Amount
                      <ArrowDownUp className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Review Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6EAF0]">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/invoices/${inv.id}/review`}
                          className="font-semibold text-[#172B4D] hover:text-[#4169E1] tabular-nums"
                        >
                          {inv.invoice_number || 'Missing #'}
                        </Link>
                        {inv.is_demo_data && <DemoBadge label="Demo" />}
                      </div>
                      <p className="max-w-44 truncate text-[11px] text-[#667085]">{inv.original_filename}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="max-w-48 truncate font-medium text-[#172B4D]">
                        {inv.vendor_name || 'Unidentified'}
                      </p>
                      {inv.open_exceptions_count > 0 && (
                        <span className="text-[11px] font-medium text-[#F79009]">
                          {inv.open_exceptions_count} warning(s)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#667085] whitespace-nowrap tabular-nums">
                      {formatDate(inv.invoice_date)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#667085] whitespace-nowrap tabular-nums">
                      {formatDate(inv.due_date)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-[#172B4D] whitespace-nowrap tabular-nums">
                      {formatCurrency(inv.grand_total, inv.currency)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <InvoiceStatusBadge status={inv.status} size="xs" />
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <ReviewStatusBadge status={inv.review_status} />
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          to={`/invoices/${inv.id}/review`}
                          title="Inspect & Edit Invoice"
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E6EAF0] bg-white px-2.5 text-xs font-medium text-[#172B4D] hover:border-[#D5E2FF] hover:text-[#4169E1]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Review
                        </Link>
                        <button
                          type="button"
                          title="Download Original Document"
                          aria-label={`Download ${inv.original_filename}`}
                          onClick={() => handleDownload(inv)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E6EAF0] bg-white text-[#667085] hover:bg-slate-50 hover:text-[#172B4D]"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete Invoice"
                          aria-label={`Delete ${inv.invoice_number || inv.original_filename}`}
                          onClick={() => setDeleteTarget(inv)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E6EAF0] bg-white text-[#667085] hover:border-red-200 hover:bg-red-50 hover:text-[#F04438]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List (< 768px) */}
          <div className="divide-y divide-[#E6EAF0] md:hidden">
            {invoices.map((inv) => (
              <div key={inv.id} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        to={`/invoices/${inv.id}/review`}
                        className="text-sm font-semibold text-[#172B4D] tabular-nums"
                      >
                        {inv.invoice_number || 'Missing #'}
                      </Link>
                      {inv.is_demo_data && <DemoBadge label="Demo" />}
                    </div>
                    <p className="truncate text-xs text-[#667085]">{inv.vendor_name || inv.original_filename}</p>
                  </div>
                  <span className="text-sm font-bold text-[#172B4D] tabular-nums">
                    {formatCurrency(inv.grand_total, inv.currency)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <InvoiceStatusBadge status={inv.status} size="xs" />
                  <ReviewStatusBadge status={inv.review_status} />
                  <span className="text-[11px] text-[#667085]">Due: {formatDate(inv.due_date)}</span>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <Link
                    to={`/invoices/${inv.id}/review`}
                    className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#4169E1] px-3 text-xs font-medium text-white"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Review &amp; Edit
                  </Link>
                  <button
                    type="button"
                    aria-label="Download original file"
                    onClick={() => handleDownload(inv)}
                    className="inline-flex min-h-9 w-10 items-center justify-center rounded-lg border border-[#E6EAF0] bg-white text-[#172B4D]"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete invoice"
                    onClick={() => setDeleteTarget(inv)}
                    className="inline-flex min-h-9 w-10 items-center justify-center rounded-lg border border-[#E6EAF0] bg-white text-[#F04438]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <Pagination page={page} totalCount={count} pageSize={15} onPageChange={setPage} />
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Invoice Record"
        description={`Are you sure you want to permanently delete "${
          deleteTarget?.invoice_number || deleteTarget?.original_filename
        }" and its stored document? This action cannot be undone.`}
        confirmLabel="Delete Permanently"
        variant="danger"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
