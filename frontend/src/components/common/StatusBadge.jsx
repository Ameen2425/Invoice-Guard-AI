import { EXCEPTION_CONFIG, REVIEW_STATUS_CONFIG, STATUS_CONFIG } from '../../utils/formatters';

export function InvoiceStatusBadge({ status, size = 'sm' }) {
  const cfg = STATUS_CONFIG[status] || {
    label: status || 'Unknown',
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    dot: 'bg-slate-400',
    border: 'border-slate-200',
  };
  const pad = size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap ${cfg.bg} ${cfg.text} ${cfg.border} ${pad}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

export function ReviewStatusBadge({ status }) {
  const cfg = REVIEW_STATUS_CONFIG[status] || {
    label: status || 'Unreviewed',
    bg: 'bg-slate-100',
    text: 'text-slate-600',
  };
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ${cfg.bg} ${cfg.text}`}
    >
      {cfg.label}
    </span>
  );
}

export function ExceptionTypeBadge({ type }) {
  const cfg = EXCEPTION_CONFIG[type] || {
    label: type || 'Exception',
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    border: 'border-slate-200',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${cfg.bg} ${cfg.text} ${cfg.border}`}
    >
      {cfg.label}
    </span>
  );
}

export function DemoBadge({ label = 'Demo Sample' }) {
  return (
    <span className="inline-flex items-center rounded-md border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-[#4F46E5] uppercase">
      {label}
    </span>
  );
}
