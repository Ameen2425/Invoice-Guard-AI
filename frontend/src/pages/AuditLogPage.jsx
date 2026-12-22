import { ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { EmptyState } from '../components/common/EmptyState';
import { TableSkeleton } from '../components/common/Skeleton';
import { useToast } from '../hooks/useToast';
import { auditApi } from '../services/api';
import { extractApiError, formatDateTime } from '../utils/formatters';

export function AuditLogPage() {
  const toast = useToast();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAudit = useCallback(async () => {
    setLoading(true);
    try {
      const res = await auditApi.list({ page_size: 40 });
      setEvents(res.data.results || []);
    } catch (err) {
      toast.error('Failed to load audit log', extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAudit();
  }, [loadAudit]);

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#D5E2FF] bg-[#EEF4FF]/60 px-4 py-3 text-xs text-[#172B4D]">
        <strong>Immutable Audit Trail:</strong> Audit events are append-only and read-only. Ordinary
        users cannot edit or delete historical governance records.
      </div>

      {loading ? (
        <TableSkeleton rows={6} cols={4} />
      ) : events.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No system audit events recorded yet"
          description="Actions such as invoice uploads, edits, risk evaluations, and approvals will appear here."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E6EAF0] bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E6EAF0] text-left text-xs">
              <thead className="bg-[#F7F9FC] font-medium text-[#667085]">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Event Type</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6EAF0]">
                {events.map((ev) => (
                  <tr key={ev.id}>
                    <td className="px-4 py-3 text-[#667085] whitespace-nowrap">
                      {formatDateTime(ev.created_at)}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#172B4D]">{ev.actor_username}</td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px]">
                        {ev.event_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#667085]">
                      {ev.entity_type} #{ev.entity_id}
                    </td>
                    <td className="px-4 py-3 text-[#172B4D]">{ev.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
