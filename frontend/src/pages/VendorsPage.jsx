import { Building2, CheckCircle2, Eye, Plus, Search, ShieldCheck, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { Pagination } from '../components/common/Pagination';
import { TableSkeleton } from '../components/common/Skeleton';
import { useToast } from '../hooks/useToast';
import { vendorsApi } from '../services/api';
import { extractApiError, formatCurrency, formatDate } from '../utils/formatters';

export function VendorsPage() {
  const toast = useToast();

  const [vendors, setVendors] = useState([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [verifiedFilter, setVerifiedFilter] = useState('');
  const [sort, setSort] = useState('-total_invoice_value');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newVendor, setNewVendor] = useState({
    name: '',
    tax_id: '',
    email: '',
    phone: '',
    address: '',
    is_verified: true,
  });

  const loadVendors = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, page_size: 15, sort };
      if (search.trim()) params.search = search.trim();
      if (verifiedFilter) params.verified = verifiedFilter;
      const res = await vendorsApi.list(params);
      setVendors(res.data.results || []);
      setCount(res.data.count || 0);
    } catch (err) {
      toast.error('Failed to load vendors', extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [page, sort, search, verifiedFilter, toast]);

  useEffect(() => {
    const t = setTimeout(loadVendors, 180);
    return () => clearTimeout(t);
  }, [loadVendors]);

  const handleCreateVendor = async (e) => {
    e.preventDefault();
    if (!newVendor.name.trim()) return;
    setCreating(true);
    try {
      await vendorsApi.create(newVendor);
      toast.success('Vendor created', `${newVendor.name} added to supplier directory.`);
      setCreateOpen(false);
      setNewVendor({ name: '', tax_id: '', email: '', phone: '', address: '', is_verified: true });
      await loadVendors();
    } catch (err) {
      toast.error('Create vendor failed', extractApiError(err));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-sm text-[#64748B]">
          Canonical municipal supplier directory with normalized duplicate matching and historical spend.
        </p>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-[#4338CA]"
        >
          <Plus className="h-4 w-4" />
          Add Vendor
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E5E7EB] bg-white p-4 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by vendor name, Tax ID, code, or email..."
            className="h-9.5 w-full rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] pr-3 pl-9 text-sm focus:border-[#4F46E5] focus:bg-white focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Verification status"
            value={verifiedFilter}
            onChange={(e) => {
              setVerifiedFilter(e.target.value);
              setPage(1);
            }}
            className="h-9.5 rounded-lg border border-[#E5E7EB] bg-white px-3 text-xs font-medium text-[#111827]"
          >
            <option value="">All Vendors</option>
            <option value="true">Verified Suppliers</option>
            <option value="false">Unverified / New</option>
          </select>
          <select
            aria-label="Sort vendors"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="h-9.5 rounded-lg border border-[#E5E7EB] bg-white px-3 text-xs font-medium text-[#111827]"
          >
            <option value="-total_invoice_value">Highest Spend</option>
            <option value="-invoice_count">Most Invoices</option>
            <option value="name">Name (A–Z)</option>
            <option value="-created_at">Recently Added</option>
          </select>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : vendors.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No vendors registered yet"
          description="Vendors are automatically linked or created when supplier invoices are processed, or you can add a supplier manually."
          action={
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
              Add First Vendor
            </button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
          <div className="hidden overflow-x-auto md:block">
            <table className="min-w-full divide-y divide-[#E5E7EB] text-left text-sm">
              <thead className="bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Vendor</th>
                  <th className="px-5 py-3">Tax ID / Identity</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Invoices</th>
                  <th className="px-5 py-3 text-right">Total Value</th>
                  <th className="px-5 py-3">Last Invoice</th>
                  <th className="px-5 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {vendors.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <Link to={`/vendors/${v.id}`} className="font-semibold text-[#111827] hover:text-[#4F46E5]">
                        {v.name}
                      </Link>
                      <p className="text-[11px] text-[#64748B]">
                        {v.vendor_code} {v.email ? `· ${v.email}` : ''}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#64748B]">
                      <p className="font-medium text-[#111827] tabular-nums">{v.tax_id || '—'}</p>
                      <p className="truncate text-[11px] text-[#64748B]">Key: {v.normalized_name}</p>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      {v.is_verified ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-[#16A34A]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-[#64748B]">
                          Auto-Matched
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right font-medium text-[#111827] tabular-nums">
                      {v.invoice_count}
                      {v.open_exception_count > 0 && (
                        <span className="block text-[11px] text-[#D97706]">
                          {v.open_exception_count} open exc.
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold text-[#111827] tabular-nums">
                      {formatCurrency(v.total_invoice_value)}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#64748B] tabular-nums">
                      {formatDate(v.last_invoice_date)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        to={`/vendors/${v.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] hover:border-indigo-200 hover:text-[#4F46E5]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Profile
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="divide-y divide-[#E5E7EB] md:hidden">
            {vendors.map((v) => (
              <Link key={v.id} to={`/vendors/${v.id}`} className="block space-y-2 p-4 hover:bg-slate-50">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#111827]">{v.name}</p>
                    <p className="text-xs text-[#64748B]">
                      {v.vendor_code} {v.tax_id ? `· ${v.tax_id}` : ''}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-[#111827] tabular-nums">
                    {formatCurrency(v.total_invoice_value)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-[#64748B]">
                  <span>{v.invoice_count} invoice(s)</span>
                  <span>{v.is_verified ? 'Verified' : 'Auto-Matched'}</span>
                </div>
              </Link>
            ))}
          </div>

          <Pagination page={page} totalCount={count} pageSize={15} onPageChange={setPage} />
        </div>
      )}

      {/* Add Vendor Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#4F46E5]" />
                <h3 className="text-base font-semibold text-[#111827]">Register Supplier</h3>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateVendor} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#111827]">Vendor Legal Name *</label>
                <input
                  type="text"
                  required
                  value={newVendor.name}
                  onChange={(e) => setNewVendor({ ...newVendor, name: e.target.value })}
                  className="h-9.5 w-full rounded-lg border border-[#E5E7EB] px-3 text-sm focus:border-[#4F46E5] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#111827]">Tax ID / EIN</label>
                  <input
                    type="text"
                    value={newVendor.tax_id}
                    onChange={(e) => setNewVendor({ ...newVendor, tax_id: e.target.value })}
                    className="h-9.5 w-full rounded-lg border border-[#E5E7EB] px-3 text-sm focus:border-[#4F46E5] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#111827]">Billing Email</label>
                  <input
                    type="email"
                    value={newVendor.email}
                    onChange={(e) => setNewVendor({ ...newVendor, email: e.target.value })}
                    className="h-9.5 w-full rounded-lg border border-[#E5E7EB] px-3 text-sm focus:border-[#4F46E5] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#111827]">Address</label>
                <input
                  type="text"
                  value={newVendor.address}
                  onChange={(e) => setNewVendor({ ...newVendor, address: e.target.value })}
                  className="h-9.5 w-full rounded-lg border border-[#E5E7EB] px-3 text-sm focus:border-[#4F46E5] focus:outline-none"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-[#111827]">
                <input
                  type="checkbox"
                  checked={newVendor.is_verified}
                  onChange={(e) => setNewVendor({ ...newVendor, is_verified: e.target.checked })}
                  className="rounded border-[#E5E7EB] text-[#4F46E5]"
                />
                Mark as verified municipal supplier
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-lg border border-[#E5E7EB] px-4 py-2 text-xs font-medium text-[#111827]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338CA] disabled:opacity-60"
                >
                  {creating ? 'Saving...' : 'Create Vendor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
