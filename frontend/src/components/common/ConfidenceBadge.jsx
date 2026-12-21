import { AlertTriangle, CheckCircle2, Edit3, HelpCircle } from 'lucide-react';

export function ConfidenceBadge({
  confidence,
  isMissing = false,
  isManuallyEdited = false,
  threshold = 0.75,
}) {
  if (isManuallyEdited) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[11px] font-medium text-[#4F46E5]">
        <Edit3 className="h-3 w-3" />
        Edited
      </span>
    );
  }

  if (isMissing) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-1.5 py-0.5 text-[11px] font-medium text-[#DC2626]">
        <HelpCircle className="h-3 w-3" />
        Missing
      </span>
    );
  }

  if (confidence === null || confidence === undefined) {
    return null;
  }

  const pct = Math.round(Number(confidence) * 100);
  if (confidence < threshold) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-[#D97706] tabular-nums">
        <AlertTriangle className="h-3 w-3" />
        {pct}% Low
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-[#16A34A] tabular-nums">
      <CheckCircle2 className="h-3 w-3" />
      {pct}%
    </span>
  );
}
