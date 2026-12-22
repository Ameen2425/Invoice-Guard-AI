import { CheckCircle2, ClipboardList, GitCompare, PackageCheck, Plus, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { TableSkeleton } from '../components/common/Skeleton';
import { Tabs } from '../components/common/ui';
import { useToast } from '../hooks/useToast';
import { procurementApi, vendorsApi } from '../services/api';
import { extractApiError, formatCurrency, formatDate } from '../utils/formatters';

const MATCH_BADGE = {
  matched: 'bg-emerald-50 text-[#12B76A] border-emerald-200',
  partial: 'bg-amber-50 text-[#F79009] border-amber-200',
  mismatch: 'bg-red-50 text-[#F04438] border-red-200',
  unmatched: 'bg-slate-100 text-[#667085] border-slate-200',
};

export function ProcurementMatchingPage() {
  const toast = useToast();
  const [tab, setTab] = useState('matches');
  const [loading, setLoading] = useState(true);

  const [matches, setMatches] = useState([]);
  const [pos, setPos] = useState([]);
  const [grns, setGrns] = useState([]);
  const [vendors, setVendors] = useState([]);

  const [poModalOpen, setPoModalOpen] = useState(false);
  const [creatingPo, setCreatingPo] = useState(false);
  const [poForm, setPoForm] = useState({
    po_number: '',
    vendor: '',
    department: 'Public Works',
    order_date: new Date().toISOString().slice(0, 10),
    description: '',
    quantity: '1',
    unit_price: '0.00',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, pRes, gRes, vRes] = await Promise.all([
        procurementApi.listMatches({ page_size: 30 }),
        procurementApi.listPOs({ page_size: 30 }),
        procurementApi.listGRNs({ page_size: 30 }),
        vendorsApi.list({ page_size: 100 }),
      ]);
      setMatches(mRes.data.results || []);
      setPos(pRes.data.results || []);
      setGrns(gRes.data.results || []);
      setVendors(vRes.data.results || []);
    } catch (err) {
      toast.error('Failed to load procurement data', extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreatePO = async (e) => {
    e.preventDefault();
    setCreatingPo(true);
    try {
      await procurementApi.createPO({
        po_number: poForm.po_number.trim(),
        vendor: Number(poForm.vendor),
        department: poForm.department.trim(),
        order_date: poForm.order_date,
        line_items: [
          {
            line_number: 1,
            description: poForm.description.trim() || 'Municipal Goods/Services',
            quantity: Number(poForm.quantity),
            unit_price: Number(poForm.unit_price).toFixed(2),
          },
        ],
      });
      toast.success('Purchase Order created', `${poForm.po_number} saved.`);
      setPoModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error('Create PO failed', extractApiError(err));
    } finally {
      setCreatingPo(false);
    }
  };

  const handleRecordGRN = async (po) => {
    const firstLine = po.line_items?.[0];
    if (!firstLine) return;
    try {
      await procurementApi.createGRN({
        grn_number: `GRN-${po.po_number}-${Date.now().toString().slice(-4)}`,
        purchase_order: po.id,
        received_date: new Date().toISOString().slice(0, 10),
        line_items: [{ po_line_item: firstLine.id, quantity_received: firstLine.quantity }],
      });
      toast.success('Goods Receipt recorded', `3-way receipt logged for ${po.po_number}.`);
      await loadAll();
    } catch (err) {
      toast.error('GRN creation failed', extractApiError(err));
    }
  };

  const handleRunMatch = async (invoiceId) => {
    try {
      await procurementApi.runMatch(invoiceId);
      toast.success('Matching refreshed', 'PO/GRN comparison updated.');
      await loadAll();
    } catch (err) {
      toast.error('Matching failed', extractApiError(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-sm text-[#667085]">
          2-Way (PO vs. Invoice) and 3-Way (PO vs. Goods Receipt vs. Invoice) procurement matching.
        </p>
        <button
          type="button"
          onClick={() => setPoModalOpen(true)}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#4169E1] px-4 py-2 text-sm font-medium text-white hover:bg-[#3558C8]"
        >
          <Plus className="h-4 w-4" />
          New Purchase Order
        </button>
      </div>

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'matches', label: '2-Way & 3-Way Matches', icon: GitCompare, badge: matches.length },
          { id: 'pos', label: 'Purchase Orders', icon: ClipboardList, badge: pos.length },
          { id: 'grns', label: 'Goods Receipts (GRN)', icon: PackageCheck, badge: grns.length },
        ]}
      />

      {loading ? (
        <TableSkeleton rows={5} cols={5} />
      ) : tab === 'matches' ? (
        matches.length === 0 ? (
          <EmptyState icon={GitCompare} title="No invoice match records yet" />
        ) : (
          <div className="space-y-3">
            {matches.map((m) => (
              <div key={m.id} className="rounded-xl border border-[#E6EAF0] bg-white p-4">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        MATCH_BADGE[m.match_status] || MATCH_BADGE.unmatched
                      }`}
                    >
                      {m.match_status.toUpperCase()} · {m.match_type.replace('_', '-')}
                    </span>
                    <Link
                      to={`/invoices/${m.invoice}/review`}
                      className="text-sm font-semibold text-[#172B4D] hover:text-[#4169E1]"
                    >
                      {m.invoice_number || `Invoice #${m.invoice}`}
                    </Link>
                    {m.po_number && (
                      <span className="text-xs text-[#667085]">· PO: {m.po_number}</span>
                    )}
                    {m.grn_number && (
                      <span className="text-xs text-[#12B76A]">· GRN: {m.grn_number}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRunMatch(m.invoice)}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-[#E6EAF0] bg-white px-3 text-xs font-medium text-[#172B4D] hover:bg-slate-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Re-run Match
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-[#F7F9FC] p-3 text-xs sm:grid-cols-4">
                  <div>
                    <span className="text-[#667085]">PO Amount</span>
                    <p className="font-semibold text-[#172B4D] tabular-nums">
                      {m.comparison_summary?.po_total ? `$${m.comparison_summary.po_total}` : '—'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#667085]">Invoice Amount</span>
                    <p className="font-semibold text-[#172B4D] tabular-nums">
                      {m.comparison_summary?.invoice_amount
                        ? `$${m.comparison_summary.invoice_amount}`
                        : '—'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#667085]">Price Variance</span>
                    <p className="font-semibold text-[#172B4D] tabular-nums">{m.price_variance}</p>
                  </div>
                  <div>
                    <span className="text-[#667085]">Qty Variance</span>
                    <p className="font-semibold text-[#172B4D] tabular-nums">{m.quantity_variance}</p>
                  </div>
                </div>

                {m.exceptions?.length > 0 && (
                  <div className="mt-2.5 space-y-1">
                    {m.exceptions.map((ex) => (
                      <p key={ex.id} className="text-xs text-[#F79009]">
                        • {ex.reason}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      ) : tab === 'pos' ? (
        pos.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No Purchase Orders yet" />
        ) : (
          <div className="overflow-hidden rounded-xl border border-[#E6EAF0] bg-white">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[#E6EAF0] text-left text-sm">
                <thead className="bg-[#F7F9FC] text-xs font-medium text-[#667085]">
                  <tr>
                    <th className="px-4 py-3">PO Number</th>
                    <th className="px-4 py-3">Vendor</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Order Date</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Goods Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6EAF0]">
                  {pos.map((po) => (
                    <tr key={po.id}>
                      <td className="px-4 py-3 font-semibold text-[#172B4D] tabular-nums">{po.po_number}</td>
                      <td className="px-4 py-3 text-xs text-[#172B4D]">{po.vendor_name}</td>
                      <td className="px-4 py-3 text-xs text-[#667085]">{po.department}</td>
                      <td className="px-4 py-3 text-xs text-[#667085] tabular-nums">{formatDate(po.order_date)}</td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">
                        {formatCurrency(po.total_amount, po.currency)}
                      </td>
                      <td className="px-4 py-3 text-xs uppercase">{po.status}</td>
                      <td className="px-4 py-3 text-right">
                        {po.grn_count === 0 ? (
                          <button
                            type="button"
                            onClick={() => handleRecordGRN(po)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E6EAF0] px-2.5 py-1 text-xs font-medium text-[#4169E1] hover:bg-[#EEF4FF]"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Record Receipt
                          </button>
                        ) : (
                          <span className="text-xs font-medium text-[#12B76A]">{po.grn_count} GRN</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : grns.length === 0 ? (
        <EmptyState icon={PackageCheck} title="No Goods Receipts recorded yet" />
      ) : (
        <div className="space-y-3">
          {grns.map((g) => (
            <div key={g.id} className="rounded-xl border border-[#E6EAF0] bg-white p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#172B4D]">{g.grn_number}</span>
                <span className="text-[#667085]">PO: {g.po_number} · Received {formatDate(g.received_date)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {poModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={handleCreatePO}
            className="w-full max-w-md space-y-3.5 rounded-2xl border border-[#E6EAF0] bg-white p-6 shadow-xl"
          >
            <h3 className="text-base font-semibold text-[#172B4D]">Create Purchase Order</h3>
            <div>
              <label className="mb-1 block text-xs font-medium">PO Number *</label>
              <input
                type="text"
                required
                placeholder="PO-2026-105"
                value={poForm.po_number}
                onChange={(e) => setPoForm({ ...poForm, po_number: e.target.value })}
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Supplier *</label>
              <select
                required
                value={poForm.vendor}
                onChange={(e) => setPoForm({ ...poForm, vendor: e.target.value })}
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm"
              >
                <option value="">Select vendor...</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Line Description *</label>
              <input
                type="text"
                required
                value={poForm.description}
                onChange={(e) => setPoForm({ ...poForm, description: e.target.value })}
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Qty *</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={poForm.quantity}
                  onChange={(e) => setPoForm({ ...poForm, quantity: e.target.value })}
                  className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Unit Price *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={poForm.unit_price}
                  onChange={(e) => setPoForm({ ...poForm, unit_price: e.target.value })}
                  className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPoModalOpen(false)}
                className="rounded-lg border border-[#E6EAF0] px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingPo}
                className="rounded-lg bg-[#4169E1] px-4 py-2 text-xs font-semibold text-white"
              >
                {creatingPo ? 'Creating...' : 'Save PO'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
