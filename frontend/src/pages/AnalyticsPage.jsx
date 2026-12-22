import { AlertTriangle, BarChart3, Clock, DollarSign, Download, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '../components/common/EmptyState';
import { CardSkeleton, KpiSkeletonGrid } from '../components/common/Skeleton';
import { useToast } from '../hooks/useToast';
import { analyticsApi } from '../services/api';
import { extractApiError, formatCurrency } from '../utils/formatters';

const STATUS_COLORS = ['#4169E1', '#F79009', '#F04438', '#12B76A', '#667085'];

export function AnalyticsPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await analyticsApi.overview();
      setData(res.data);
    } catch (err) {
      toast.error('Failed to load analytics', extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading) {
    return (
      <div className="space-y-6">
        <KpiSkeletonGrid count={4} />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <CardSkeleton height="h-80" />
          <CardSkeleton height="h-80" />
        </div>
      </div>
    );
  }

  if (!data) {
    return <EmptyState icon={BarChart3} title="Analytics unavailable" />;
  }

  const summary = data.summary || {};
  const perf = data.processing_performance || {};
  const monthly = data.monthly_processing || [];
  const statusDist = data.status_distribution || [];
  const excStats = data.exception_statistics || [];
  const vendorVol = data.vendor_volume || [];

  const handleExport = async (fmt) => {
    try {
      const res = await analyticsApi.exportBlob(fmt);
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `invoiceguard_report.${fmt}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Report exported', `Downloaded ${fmt.toUpperCase()} report.`);
    } catch (err) {
      toast.error('Export failed', extractApiError(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-sm text-[#667085]">
          Database-driven financial, exception, supplier, and OCR extraction performance analytics.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {summary.demo_count > 0 && (
            <span className="inline-flex items-center rounded-full border border-[#D5E2FF] bg-[#EEF4FF] px-3 py-1 text-xs font-medium text-[#4169E1]">
              Includes {summary.demo_count} demo sample(s)
            </span>
          )}
          <button
            type="button"
            onClick={() => handleExport('csv')}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E6EAF0] bg-white px-3 text-xs font-medium text-[#172B4D] hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => handleExport('pdf')}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#4169E1] px-3 text-xs font-medium text-white hover:bg-[#3558C8]"
          >
            <Download className="h-3.5 w-3.5" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#E6EAF0] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#667085]">Total Invoice Value</span>
            <DollarSign className="h-4.5 w-4.5 text-[#4169E1]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#172B4D] tabular-nums">
            {formatCurrency(summary.total_invoice_value)}
          </p>
          <p className="mt-1 text-xs text-[#667085] tabular-nums">
            {formatCurrency(summary.reviewed_value)} human-reviewed
          </p>
        </div>

        <div className="rounded-xl border border-[#E6EAF0] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#667085]">Exception Resolution Rate</span>
            <AlertTriangle className="h-4.5 w-4.5 text-[#F79009]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#172B4D] tabular-nums">
            {summary.resolution_rate}%
          </p>
          <p className="mt-1 text-xs text-[#667085] tabular-nums">
            {summary.resolved_exceptions} resolved · {summary.open_exceptions} open
          </p>
        </div>

        <div className="rounded-xl border border-[#E6EAF0] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#667085]">Avg Extraction Speed</span>
            <Clock className="h-4.5 w-4.5 text-[#4169E1]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#172B4D] tabular-nums">
            {perf.avg_processing_time_ms} ms
          </p>
          <p className="mt-1 text-xs text-[#667085] tabular-nums">
            Across {perf.total_extractions} extracted documents
          </p>
        </div>

        <div className="rounded-xl border border-[#E6EAF0] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#667085]">Mean Field Confidence</span>
            <ShieldCheck className="h-4.5 w-4.5 text-[#12B76A]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#172B4D] tabular-nums">
            {perf.avg_confidence}%
          </p>
          <p className="mt-1 text-xs text-[#667085] tabular-nums">
            {perf.blurry_scan_count} blurry scan(s) · {perf.manually_edited_invoices} human-edited
          </p>
        </div>
      </div>

      {summary.total_invoices === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No analytics data recorded yet"
          description="Upload and process invoices to populate monthly volume, vendor spend, exception statistics, and OCR performance charts."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Monthly Invoice Processing Value & Volume */}
            <div className="rounded-xl border border-[#E6EAF0] bg-white p-5">
              <h2 className="text-sm font-semibold text-[#172B4D]">Monthly Invoice Value &amp; Volume</h2>
              <p className="mb-4 text-xs text-[#667085]">Cumulative monetary value processed per month</p>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthly} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="valGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4169E1" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#4169E1" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E6EAF0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#667085', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#667085', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      formatter={(value) => formatCurrency(value)}
                      contentStyle={{ borderRadius: '0.75rem', borderColor: '#E6EAF0', fontSize: '12px' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="total_value"
                      name="Total Value"
                      stroke="#4169E1"
                      strokeWidth={2}
                      fill="url(#valGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Exception Statistics */}
            <div className="rounded-xl border border-[#E6EAF0] bg-white p-5">
              <h2 className="text-sm font-semibold text-[#172B4D]">Exception Statistics by Category</h2>
              <p className="mb-4 text-xs text-[#667085]">Open vs resolved validation alerts</p>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={excStats} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E6EAF0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#667085', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fill: '#667085', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: '0.75rem', borderColor: '#E6EAF0', fontSize: '12px' }} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="open_count" name="Open" stackId="a" fill="#F79009" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="resolved_count" name="Resolved" stackId="a" fill="#12B76A" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Status Distribution */}
            <div className="rounded-xl border border-[#E6EAF0] bg-white p-5">
              <h2 className="text-sm font-semibold text-[#172B4D]">Invoice Status Distribution</h2>
              <p className="mb-4 text-xs text-[#667085]">Count of invoices by current workflow state</p>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statusDist} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E6EAF0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#667085', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fill: '#667085', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: '0.75rem', borderColor: '#E6EAF0', fontSize: '12px' }} />
                    <Bar dataKey="count" name="Invoices" radius={[4, 4, 0, 0]}>
                      {statusDist.map((entry, idx) => (
                        <Cell key={entry.status} fill={STATUS_COLORS[idx % STATUS_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Vendor-wise Invoice Volume */}
            <div className="rounded-xl border border-[#E6EAF0] bg-white p-5">
              <h2 className="text-sm font-semibold text-[#172B4D]">Top Suppliers by Spend</h2>
              <p className="mb-4 text-xs text-[#667085]">Actual vendor totals aggregated from database</p>
              {vendorVol.length === 0 ? (
                <p className="py-16 text-center text-xs text-[#667085]">No vendor spend records yet.</p>
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={vendorVol.slice(0, 6)}
                      layout="vertical"
                      margin={{ top: 0, right: 16, left: 10, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E6EAF0" horizontal={false} />
                      <XAxis type="number" tick={{ fill: '#667085', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={140}
                        tick={{ fill: '#172B4D', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(value) => formatCurrency(value)}
                        contentStyle={{ borderRadius: '0.75rem', borderColor: '#E6EAF0', fontSize: '12px' }}
                      />
                      <Bar dataKey="total_value" name="Total Value" fill="#4169E1" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Processing Performance & Vendor Table */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-[#E6EAF0] bg-white p-5">
              <h2 className="mb-3 text-sm font-semibold text-[#172B4D]">Measured Processing Performance</h2>
              <dl className="divide-y divide-[#E6EAF0] text-xs">
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#667085]">Average Extraction Latency</dt>
                  <dd className="font-semibold text-[#172B4D] tabular-nums">{perf.avg_processing_time_ms} ms</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#667085]">Mean OCR / AI Field Confidence</dt>
                  <dd className="font-semibold text-[#172B4D] tabular-nums">{perf.avg_confidence}%</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#667085]">Mean Document Clarity Score</dt>
                  <dd className="font-semibold text-[#172B4D] tabular-nums">{perf.avg_image_quality}/100</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#667085]">Blurry Scans Detected</dt>
                  <dd className="font-semibold text-[#F79009] tabular-nums">{perf.blurry_scan_count}</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#667085]">Invoices Corrected by Staff</dt>
                  <dd className="font-semibold text-[#4169E1] tabular-nums">{perf.manually_edited_invoices}</dd>
                </div>
                {(perf.extraction_by_mode || []).map((m) => (
                  <div key={m.extraction_mode} className="flex justify-between py-2.5">
                    <dt className="text-[#667085]">Provider Mode: {m.extraction_mode}</dt>
                    <dd className="font-semibold text-[#172B4D] tabular-nums">{m.count} invoice(s)</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="overflow-hidden rounded-xl border border-[#E6EAF0] bg-white">
              <div className="border-b border-[#E6EAF0] px-5 py-4">
                <h2 className="text-sm font-semibold text-[#172B4D]">Vendor Volume Breakdown</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-[#E6EAF0] text-left text-xs">
                  <thead className="bg-[#F7F9FC] text-[#667085]">
                    <tr>
                      <th className="px-4 py-2.5">Supplier</th>
                      <th className="px-4 py-2.5 text-right">Invoices</th>
                      <th className="px-4 py-2.5 text-right">Open Exc.</th>
                      <th className="px-4 py-2.5 text-right">Total Spend</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6EAF0]">
                    {vendorVol.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-medium text-[#172B4D]">
                          <Link to={`/vendors/${v.id}`} className="hover:text-[#4169E1]">
                            {v.name}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{v.invoice_count}</td>
                        <td className="px-4 py-2.5 text-right text-[#F79009] tabular-nums">
                          {v.open_exceptions}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-[#172B4D] tabular-nums">
                          {formatCurrency(v.total_value)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
