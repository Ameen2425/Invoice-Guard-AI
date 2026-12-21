import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  CopyCheck,
  Database,
  Eye,
  FileText,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '../components/common/EmptyState';
import { CardSkeleton, KpiSkeletonGrid } from '../components/common/Skeleton';
import { DemoBadge, ExceptionTypeBadge, InvoiceStatusBadge } from '../components/common/StatusBadge';
import { useToast } from '../hooks/useToast';
import { analyticsApi, invoicesApi } from '../services/api';
import { extractApiError, formatCurrency, formatDate, formatDateTime } from '../utils/formatters';

const STATUS_BAR_COLORS = {
  ready_for_review: '#4F46E5',
  needs_review: '#D97706',
  possible_duplicate: '#DC2626',
  reviewed: '#16A34A',
  rejected: '#64748B',
};

export function DashboardPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [seeding, setSeeding] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await analyticsApi.dashboard();
      setData(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load dashboard metrics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleLoadDemoSamples = async () => {
    setSeeding(true);
    try {
      const res = await invoicesApi.generateDemoSamples();
      toast.success(
        'Demo sample documents processed',
        `Created ${res.data.count} sample invoices through the real OCR & validation pipeline.`
      );
      await loadDashboard();
    } catch (err) {
      toast.error('Failed to generate sample invoices', extractApiError(err));
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <KpiSkeletonGrid count={4} />
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2">
            <CardSkeleton height="h-80" />
          </div>
          <CardSkeleton height="h-80" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Unable to load dashboard data"
        description={error}
        action={
          <button
            type="button"
            onClick={loadDashboard}
            className="rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-medium text-white hover:bg-[#4338CA]"
          >
            Retry
          </button>
        }
      />
    );
  }

  const kpis = data?.kpis || {};
  const monthly = data?.monthly_overview || [];
  const statusDist = data?.status_distribution || [];
  const recentInvoices = data?.recent_invoices || [];
  const attentionExceptions = data?.attention_exceptions || [];
  const recentActivity = data?.recent_activity || [];

  const kpiCards = [
    {
      label: 'Total Invoices',
      value: kpis.total_invoices ?? 0,
      sub: `${formatCurrency(kpis.total_value || 0)} cumulative total`,
      icon: FileText,
      iconBg: 'bg-indigo-50 text-[#4F46E5]',
      to: '/invoices',
    },
    {
      label: 'Successfully Processed',
      value: kpis.successfully_processed ?? 0,
      sub: 'Human reviewed & verified',
      icon: CheckCircle2,
      iconBg: 'bg-emerald-50 text-[#16A34A]',
      to: '/invoices?status=reviewed',
    },
    {
      label: 'Pending Review',
      value: kpis.pending_review ?? 0,
      sub: 'Awaiting AP officer action',
      icon: Clock,
      iconBg: 'bg-amber-50 text-[#D97706]',
      to: '/pending-review',
    },
    {
      label: 'Potential Duplicates',
      value: kpis.potential_duplicates ?? 0,
      sub: 'Flagged by multi-factor match',
      icon: CopyCheck,
      iconBg: 'bg-red-50 text-[#DC2626]',
      to: '/exceptions?exception_type=potential_duplicate',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Row + Quick Upload CTA */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-[#64748B]">
            Real-time accounts payable extraction, validation, and human verification overview.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/pending-review"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-sm font-medium text-[#111827] hover:bg-slate-50"
          >
            Review Queue
            <ArrowRight className="h-4 w-4 text-[#64748B]" />
          </Link>
          <Link
            to="/upload"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-[#4338CA]"
          >
            <UploadCloud className="h-4 w-4" />
            Quick Upload Invoice
          </Link>
        </div>
      </div>

      {/* Transparent Demo Data Notice when demo records exist */}
      {kpis.demo_count > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#4F46E5]" />
            <p className="text-xs leading-relaxed text-[#111827]">
              <span className="font-semibold">Demo Dataset Active:</span> {kpis.demo_count} sample
              invoice(s) generated from real PDF/PNG test fixtures are included in current database
              metrics and clearly tagged <span className="font-semibold">DEMO SAMPLE</span>.
            </p>
          </div>
          <Link
            to="/settings"
            className="shrink-0 text-xs font-semibold text-[#4F46E5] hover:underline"
          >
            Manage Demo Data
          </Link>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="group rounded-xl border border-[#E5E7EB] bg-white p-5 transition hover:border-indigo-200 hover:shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#64748B]">{card.label}</span>
                <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${card.iconBg}`}>
                  <Icon className="h-4.5 w-4.5" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-bold tracking-tight text-[#111827] tabular-nums">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-[#64748B] group-hover:text-[#4F46E5]">{card.sub}</p>
            </Link>
          );
        })}
      </div>

      {/* Empty Onboarding Callout if 0 invoices in DB */}
      {kpis.total_invoices === 0 ? (
        <EmptyState
          icon={FileText}
          title="No invoices processed yet"
          description="Upload a real PDF, JPG, or PNG supplier invoice to run OCR extraction and validation — or generate 5 sample scenario documents (normal, missing fields, blurry scan, duplicate, incorrect total) to explore immediately."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                to="/upload"
                className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-medium text-white hover:bg-[#4338CA]"
              >
                <UploadCloud className="h-4 w-4" />
                Upload Real Invoice
              </Link>
              <button
                type="button"
                onClick={handleLoadDemoSamples}
                disabled={seeding}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-medium text-[#111827] hover:bg-slate-50 disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4 text-[#4F46E5]" />
                {seeding ? 'Generating & Running OCR...' : 'Load 5 Sample Test Invoices'}
              </button>
            </div>
          }
        />
      ) : (
        <>
          {/* Sections A & B: Charts */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            {/* A. Invoice Processing Overview */}
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 xl:col-span-2">
              <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-sm font-semibold text-[#111827]">Invoice Processing Overview</h2>
                  <p className="text-xs text-[#64748B]">
                    Monthly volume, processed approvals, pending queue, and exception trends
                  </p>
                </div>
              </div>
              {monthly.length === 0 ? (
                <div className="flex h-64 items-center justify-center text-xs text-[#64748B]">
                  No monthly trend data yet.
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthly} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                      <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#FFFFFF',
                          borderColor: '#E5E7EB',
                          borderRadius: '0.75rem',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="volume" name="Total Volume" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="processed" name="Processed" fill="#16A34A" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="pending" name="Pending" fill="#D97706" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="exceptions" name="With Exceptions" fill="#DC2626" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* B. Invoice Status Distribution */}
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
              <h2 className="text-sm font-semibold text-[#111827]">Invoice Status Distribution</h2>
              <p className="mb-4 text-xs text-[#64748B]">Live breakdown across review states</p>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={statusDist}
                    layout="vertical"
                    margin={{ top: 0, right: 12, left: 4, bottom: 0 }}
                  >
                    <XAxis type="number" allowDecimals={false} hide />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={118}
                      tick={{ fill: '#64748B', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E5E7EB',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" name="Invoices" radius={[0, 4, 4, 0]}>
                      {statusDist.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={STATUS_BAR_COLORS[entry.status] || '#4F46E5'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 space-y-2 border-t border-[#E5E7EB] pt-3">
                {statusDist.map((item) => (
                  <Link
                    key={item.status}
                    to={`/invoices?status=${item.status}`}
                    className="flex items-center justify-between text-xs hover:text-[#4F46E5]"
                  >
                    <span className="flex items-center gap-2 text-[#64748B]">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: STATUS_BAR_COLORS[item.status] || '#4F46E5' }}
                      />
                      {item.label}
                    </span>
                    <span className="font-semibold text-[#111827] tabular-nums">{item.count}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* Section C: Recent Invoices */}
          <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-[#111827]">Recent Invoices</h2>
                <p className="text-xs text-[#64748B]">Latest supplier documents ingested into the system</p>
              </div>
              <Link to="/invoices" className="text-xs font-semibold text-[#4F46E5] hover:underline">
                View all invoices
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[#E5E7EB] text-left text-sm">
                <thead className="bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <tr>
                    <th className="px-5 py-3">Invoice #</th>
                    <th className="px-5 py-3">Vendor</th>
                    <th className="px-5 py-3">Invoice Date</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] bg-white">
                  {recentInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-medium text-[#111827] whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="tabular-nums">{inv.invoice_number || 'Missing #'}</span>
                          {inv.is_demo_data && <DemoBadge />}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-[#111827]">
                        <div className="max-w-52 truncate">{inv.vendor_name || 'Unidentified vendor'}</div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#64748B] whitespace-nowrap tabular-nums">
                        {formatDate(inv.invoice_date)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-medium text-[#111827] whitespace-nowrap tabular-nums">
                        {formatCurrency(inv.grand_total, inv.currency)}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <InvoiceStatusBadge status={inv.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <Link
                          to={`/invoices/${inv.id}/review`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] hover:border-indigo-200 hover:text-[#4F46E5]"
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
          </div>

          {/* Sections D & E: Exceptions Requiring Attention + Recent Activity Timeline */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* D. Exceptions Requiring Attention */}
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-[#111827]">Exceptions Requiring Attention</h2>
                  <p className="text-xs text-[#64748B]">Unresolved validation mismatches &amp; duplicate warnings</p>
                </div>
                <Link to="/exceptions" className="text-xs font-semibold text-[#4F46E5] hover:underline">
                  Manage queue
                </Link>
              </div>
              {attentionExceptions.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#E5E7EB] py-10 text-center text-xs text-[#64748B]">
                  All detected invoice exceptions are resolved.
                </div>
              ) : (
                <div className="space-y-3">
                  {attentionExceptions.map((exc) => (
                    <div
                      key={exc.id}
                      className="flex flex-col justify-between gap-2 rounded-lg border border-[#E5E7EB] p-3.5 hover:bg-slate-50/70 sm:flex-row sm:items-start"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <ExceptionTypeBadge type={exc.exception_type} />
                          <span className="text-xs font-medium text-[#111827]">
                            {exc.invoice_number || exc.invoice_filename}
                          </span>
                          <span className="text-xs text-[#64748B]">· {exc.vendor_name}</span>
                        </div>
                        <p className="text-xs leading-relaxed text-[#64748B]">{exc.reason}</p>
                      </div>
                      <Link
                        to={`/invoices/${exc.invoice}/review`}
                        className="shrink-0 self-start rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#4F46E5] hover:bg-indigo-50"
                      >
                        Inspect
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* E. Recent Activity Timeline */}
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-[#111827]">Recent Activity Timeline</h2>
                  <p className="text-xs text-[#64748B]">Audit trail of extractions, edits, and approvals</p>
                </div>
              </div>
              {recentActivity.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#E5E7EB] py-10 text-center text-xs text-[#64748B]">
                  No audit events recorded yet.
                </div>
              ) : (
                <ol className="relative ml-2 space-y-4 border-l border-[#E5E7EB] pl-5">
                  {recentActivity.map((act) => (
                    <li key={act.id} className="relative">
                      <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#4F46E5]" />
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <Link
                          to={`/invoices/${act.invoice_id}/review`}
                          className="text-xs font-semibold text-[#111827] hover:text-[#4F46E5]"
                        >
                          {act.action_display} · {act.invoice_number}
                        </Link>
                        <span className="text-[11px] text-[#64748B]">{formatDateTime(act.created_at)}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        {act.note || 'System action recorded'} —{' '}
                        <span className="font-medium text-[#111827]">{act.actor_name}</span>
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
