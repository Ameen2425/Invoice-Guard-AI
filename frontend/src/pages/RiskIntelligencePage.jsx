import { Eye, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { TableSkeleton } from '../components/common/Skeleton';
import { useToast } from '../hooks/useToast';
import { riskApi } from '../services/api';
import { extractApiError, formatCurrency, formatDateTime } from '../utils/formatters';

const LEVEL_STYLES = {
  critical: 'bg-red-50 text-[#F04438] border-red-200',
  high: 'bg-amber-50 text-[#F79009] border-amber-200',
  medium: 'bg-[#EEF4FF] text-[#4169E1] border-[#D5E2FF]',
  low: 'bg-emerald-50 text-[#12B76A] border-emerald-200',
};

export function RiskIntelligencePage() {
  const toast = useToast();
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [levelFilter, setLevelFilter] = useState('');
  const [evaluatingId, setEvaluatingId] = useState(null);

  const loadRisk = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page_size: 30 };
      if (levelFilter) params.risk_level = levelFilter;
      const res = await riskApi.list(params);
      setAssessments(res.data.results || []);
    } catch (err) {
      toast.error('Failed to load risk assessments', extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [levelFilter, toast]);

  useEffect(() => {
    loadRisk();
  }, [loadRisk]);

  const handleReEvaluate = async (invoiceId) => {
    setEvaluatingId(invoiceId);
    try {
      await riskApi.evaluate(invoiceId);
      toast.success('Risk score updated', 'Rule-based risk evaluation refreshed.');
      await loadRisk();
    } catch (err) {
      toast.error('Risk evaluation failed', extractApiError(err));
    } finally {
      setEvaluatingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-[#667085]">
            Explainable 0–100 rule-based risk intelligence combining duplicate signals, financial
            variances, supplier verification, and amount outliers.
          </p>
        </div>
        <select
          aria-label="Filter by risk level"
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          className="h-10 rounded-lg border border-[#E6EAF0] bg-white px-3 text-xs font-medium text-[#172B4D]"
        >
          <option value="">All Risk Levels</option>
          <option value="critical">Critical (70–100)</option>
          <option value="high">High (45–69)</option>
          <option value="medium">Medium (20–44)</option>
          <option value="low">Low (0–19)</option>
        </select>
      </div>

      <div className="rounded-xl border border-[#D5E2FF] bg-[#EEF4FF]/60 px-4 py-3 text-xs text-[#172B4D]">
        <strong>Methodology Notice:</strong> Scores are deterministic, explainable rule-based
        indicators (0–100) designed to prioritize human review — not a statistical fraud probability.
      </div>

      {loading ? (
        <TableSkeleton rows={5} cols={4} />
      ) : assessments.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No risk assessments recorded"
          description="Upload or validate invoices to generate explainable risk assessments."
        />
      ) : (
        <div className="space-y-4">
          {assessments.map((ra) => (
            <div key={ra.id} className="rounded-xl border border-[#E6EAF0] bg-white p-5">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                        LEVEL_STYLES[ra.risk_level] || LEVEL_STYLES.low
                      }`}
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      {ra.score}/100 · {ra.risk_level.toUpperCase()}
                    </span>
                    <Link
                      to={`/invoices/${ra.invoice}/review`}
                      className="text-sm font-semibold text-[#172B4D] hover:text-[#4169E1] tabular-nums"
                    >
                      {ra.invoice_number || `Invoice #${ra.invoice}`}
                    </Link>
                    <span className="text-xs text-[#667085]">· {ra.vendor_name}</span>
                    {ra.grand_total && (
                      <span className="text-xs font-semibold text-[#172B4D] tabular-nums">
                        · {formatCurrency(ra.grand_total, ra.currency)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#667085]">
                    Recommended: <strong className="text-[#172B4D]">{ra.recommended_action}</strong> ·
                    Evaluated {formatDateTime(ra.evaluated_at)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={evaluatingId === ra.invoice}
                    onClick={() => handleReEvaluate(ra.invoice)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E6EAF0] bg-white px-3 py-1.5 text-xs font-medium text-[#172B4D] hover:bg-slate-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${evaluatingId === ra.invoice ? 'animate-spin' : ''}`}
                    />
                    Re-evaluate
                  </button>
                  <Link
                    to={`/invoices/${ra.invoice}/review`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#4169E1] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#3558C8]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Inspect
                  </Link>
                </div>
              </div>

              {ra.findings?.length > 0 && (
                <div className="mt-4 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {ra.findings.map((f) => (
                    <div
                      key={f.id}
                      className="rounded-lg border border-[#E6EAF0] bg-[#F7F9FC] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#172B4D]">{f.title}</span>
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-[#F79009] tabular-nums">
                          +{f.points} pts
                        </span>
                      </div>
                      <p className="mt-1 text-[#667085]">{f.explanation}</p>
                      <p className="mt-1.5 text-[11px] text-[#4169E1]">
                        Suggested: {f.suggested_action}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
