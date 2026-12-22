import { CheckCircle2, Eye, GitPullRequest, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { EmptyState } from '../components/common/EmptyState';
import { TableSkeleton } from '../components/common/Skeleton';
import { useToast } from '../hooks/useToast';
import { approvalsApi } from '../services/api';
import { extractApiError, formatCurrency, formatDateTime } from '../utils/formatters';

const WF_BADGE = {
  pending: 'bg-amber-50 text-[#F79009] border-amber-200',
  in_progress: 'bg-[#EEF4FF] text-[#4169E1] border-[#D5E2FF]',
  approved: 'bg-emerald-50 text-[#12B76A] border-emerald-200',
  rejected: 'bg-red-50 text-[#F04438] border-red-200',
};

export function ApprovalsPage() {
  const toast = useToast();
  const [workflows, setWorkflows] = useState([]);
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [rejectTarget, setRejectTarget] = useState(null);
  const [acting, setActing] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [wRes, rRes] = await Promise.all([
        approvalsApi.listWorkflows(statusFilter ? { status: statusFilter } : {}),
        approvalsApi.listRules(),
      ]);
      setWorkflows(wRes.data.results || []);
      setRules(rRes.data.results || rRes.data || []);
    } catch (err) {
      toast.error('Failed to load approval workflows', extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleApprove = async (wf) => {
    setActing(true);
    try {
      await approvalsApi.act(wf.id, { decision: 'approved', comment: 'Approved via Approval Queue.' });
      toast.success('Workflow step approved', 'Approval action recorded in audit history.');
      await loadData();
    } catch (err) {
      toast.error('Approval blocked', extractApiError(err));
    } finally {
      setActing(false);
    }
  };

  const handleReject = async (reason) => {
    if (!rejectTarget) return;
    setActing(true);
    try {
      await approvalsApi.act(rejectTarget.id, { decision: 'rejected', comment: reason });
      toast.warning('Workflow rejected', 'Invoice marked rejected.');
      setRejectTarget(null);
      await loadData();
    } catch (err) {
      toast.error('Rejection failed', extractApiError(err));
    } finally {
      setActing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-sm text-[#667085]">
          Multi-step AP approval routing with separation-of-duties enforcement. Approval prepares
          records for payment entry and never initiates automatic bank transfers.
        </p>
        <select
          aria-label="Filter workflows"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-lg border border-[#E6EAF0] bg-white px-3 text-xs font-medium"
        >
          <option value="">All Workflows</option>
          <option value="pending">Pending</option>
          <option value="in_progress">In Progress</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {/* Active Routing Rules */}
      {rules.length > 0 && (
        <div className="rounded-xl border border-[#E6EAF0] bg-white p-4">
          <h2 className="mb-2.5 text-xs font-semibold tracking-wider text-[#667085] uppercase">
            Active Routing Rules ({rules.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            {rules.map((r) => (
              <span
                key={r.id}
                className="rounded-lg border border-[#E6EAF0] bg-[#F7F9FC] px-3 py-1.5 text-xs text-[#172B4D]"
              >
                <strong>Step {r.step_order}:</strong> {r.name} (Min ${r.min_amount})
              </span>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <TableSkeleton rows={5} cols={4} />
      ) : workflows.length === 0 ? (
        <EmptyState icon={GitPullRequest} title="No approval workflows found" />
      ) : (
        <div className="space-y-3">
          {workflows.map((wf) => (
            <div key={wf.id} className="rounded-xl border border-[#E6EAF0] bg-white p-4">
              <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        WF_BADGE[wf.status] || WF_BADGE.pending
                      }`}
                    >
                      {wf.status.replace('_', ' ').toUpperCase()} · Step {wf.current_step}/{wf.total_steps}
                    </span>
                    <Link
                      to={`/invoices/${wf.invoice}/review`}
                      className="text-sm font-semibold text-[#172B4D] hover:text-[#4169E1]"
                    >
                      {wf.invoice_number || `Invoice #${wf.invoice}`}
                    </Link>
                    <span className="text-xs text-[#667085]">· {wf.vendor_name}</span>
                    {wf.grand_total && (
                      <span className="text-xs font-semibold text-[#172B4D] tabular-nums">
                        · {formatCurrency(wf.grand_total, wf.currency)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#667085]">
                    Department: {wf.department} · Risk Score: {wf.risk_score}/100 · Updated{' '}
                    {formatDateTime(wf.updated_at)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/invoices/${wf.invoice}/review`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E6EAF0] bg-white px-3 text-xs font-medium text-[#172B4D]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Inspect
                  </Link>
                  {(wf.status === 'pending' || wf.status === 'in_progress') && (
                    <>
                      <button
                        type="button"
                        disabled={acting}
                        onClick={() => handleApprove(wf)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#12B76A] px-3 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve Step
                      </button>
                      <button
                        type="button"
                        disabled={acting}
                        onClick={() => setRejectTarget(wf)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-[#F04438] hover:bg-red-100 disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(rejectTarget)}
        title="Reject Approval Workflow"
        description="Provide a mandatory audit reason for rejecting this invoice."
        confirmLabel="Reject Invoice"
        variant="danger"
        requireTextInput
        inputLabel="Rejection Reason"
        loading={acting}
        onConfirm={handleReject}
        onClose={() => setRejectTarget(null)}
      />
    </div>
  );
}
