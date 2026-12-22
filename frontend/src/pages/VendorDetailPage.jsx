import { ArrowLeft, Building2, CheckCircle2, Eye, Save } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { CardSkeleton } from '../components/common/Skeleton';
import { InvoiceStatusBadge, ReviewStatusBadge } from '../components/common/StatusBadge';
import { useToast } from '../hooks/useToast';
import { vendorsApi } from '../services/api';
import { extractApiError, formatCurrency, formatDate } from '../utils/formatters';

export function VendorDetailPage() {
  const { id } = useParams();
  const toast = useToast();

  const [vendor, setVendor] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    tax_id: '',
    email: '',
    phone: '',
    address: '',
    notes: '',
    is_verified: false,
  });

  const loadVendor = useCallback(async () => {
    setLoading(true);
    try {
      const [vRes, invRes] = await Promise.all([vendorsApi.get(id), vendorsApi.invoices(id)]);
      setVendor(vRes.data);
      setInvoices(invRes.data.results || []);
      setForm({
        name: vRes.data.name || '',
        tax_id: vRes.data.tax_id || '',
        email: vRes.data.email || '',
        phone: vRes.data.phone || '',
        address: vRes.data.address || '',
        notes: vRes.data.notes || '',
        is_verified: Boolean(vRes.data.is_verified),
      });
    } catch (err) {
      toast.error('Unable to load vendor', extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    loadVendor();
  }, [loadVendor]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await vendorsApi.update(id, form);
      setVendor(res.data);
      toast.success('Vendor updated', 'Supplier details saved to database.');
    } catch (err) {
      toast.error('Update failed', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <CardSkeleton height="h-96" />;
  if (!vendor) {
    return (
      <EmptyState
        icon={Building2}
        title="Vendor not found"
        action={
          <Link to="/vendors" className="rounded-lg bg-[#4169E1] px-4 py-2 text-xs font-semibold text-white">
            Back to Vendors
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/vendors"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E6EAF0] bg-white px-3 text-xs font-medium text-[#172B4D] hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Vendors
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-[#172B4D]">{vendor.name}</h2>
              {vendor.is_verified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-[#12B76A]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Verified
                </span>
              )}
            </div>
            <p className="text-xs text-[#667085]">
              {vendor.vendor_code} · Normalized Identity Key: <code>{vendor.normalized_name}</code>
            </p>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E6EAF0] bg-white p-4">
          <p className="text-xs font-medium text-[#667085]">Total Invoice Value</p>
          <p className="mt-2 text-2xl font-bold text-[#172B4D] tabular-nums">
            {formatCurrency(vendor.total_invoice_value)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E6EAF0] bg-white p-4">
          <p className="text-xs font-medium text-[#667085]">Invoices Processed</p>
          <p className="mt-2 text-2xl font-bold text-[#172B4D] tabular-nums">{vendor.invoice_count}</p>
        </div>
        <div className="rounded-xl border border-[#E6EAF0] bg-white p-4">
          <p className="text-xs font-medium text-[#667085]">Open Exceptions</p>
          <p className="mt-2 text-2xl font-bold text-[#F79009] tabular-nums">
            {vendor.open_exception_count}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Editable Vendor Profile */}
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-xl border border-[#E6EAF0] bg-white p-5 lg:col-span-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#172B4D]">Supplier Profile</h3>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#4169E1] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3558C8] disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#172B4D]">Vendor Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm focus:border-[#4169E1] focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#172B4D]">Tax ID</label>
              <input
                type="text"
                value={form.tax_id}
                onChange={(e) => setForm({ ...form, tax_id: e.target.value })}
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm focus:border-[#4169E1] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#172B4D]">Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm focus:border-[#4169E1] focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#172B4D]">Billing Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm focus:border-[#4169E1] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#172B4D]">Address</label>
            <textarea
              rows={2}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-lg border border-[#E6EAF0] px-3 py-2 text-sm focus:border-[#4169E1] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#172B4D]">Internal Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full rounded-lg border border-[#E6EAF0] px-3 py-2 text-sm focus:border-[#4169E1] focus:outline-none"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-[#172B4D]">
            <input
              type="checkbox"
              checked={form.is_verified}
              onChange={(e) => setForm({ ...form, is_verified: e.target.checked })}
              className="rounded border-[#E6EAF0]"
            />
            Verified City Council Supplier
          </label>
        </form>

        {/* Vendor Invoice History */}
        <div className="overflow-hidden rounded-xl border border-[#E6EAF0] bg-white lg:col-span-7">
          <div className="border-b border-[#E6EAF0] px-5 py-4">
            <h3 className="text-sm font-semibold text-[#172B4D]">
              Vendor Invoice History ({invoices.length})
            </h3>
          </div>
          {invoices.length === 0 ? (
            <p className="p-8 text-center text-xs text-[#667085]">No invoices linked to this supplier yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[#E6EAF0] text-left text-sm">
                <thead className="bg-[#F7F9FC] text-xs font-medium text-[#667085]">
                  <tr>
                    <th className="px-4 py-3">Invoice #</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Review</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6EAF0]">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-[#172B4D] tabular-nums">
                        {inv.invoice_number || inv.original_filename}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#667085] tabular-nums">
                        {formatDate(inv.invoice_date)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-[#172B4D] tabular-nums">
                        {formatCurrency(inv.grand_total, inv.currency)}
                      </td>
                      <td className="px-4 py-3">
                        <InvoiceStatusBadge status={inv.status} size="xs" />
                      </td>
                      <td className="px-4 py-3">
                        <ReviewStatusBadge status={inv.review_status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/invoices/${inv.id}/review`}
                          className="inline-flex items-center gap-1 rounded-md border border-[#E6EAF0] px-2 py-1 text-xs font-medium text-[#4169E1] hover:bg-[#EEF4FF]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Review
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
