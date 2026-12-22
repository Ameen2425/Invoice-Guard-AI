/**
 * Formatting helpers and design-system badge configurations.
 */

export function formatCurrency(value, currency = 'USD') {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (Number.isNaN(num)) return '—';
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return `${currency || 'USD'} ${num.toFixed(2)}`;
  }
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
    if (Number.isNaN(d.getTime())) return dateStr;
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    }).format(d);
  } catch {
    return dateStr;
  }
}

export function formatDateTime(isoStr) {
  if (!isoStr) return '—';
  try {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return isoStr;
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return isoStr;
  }
}

export function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const STATUS_CONFIG = {
  uploading: {
    label: 'Uploading',
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    dot: 'bg-slate-500',
    border: 'border-slate-200',
  },
  reading_document: {
    label: 'Reading Document',
    bg: 'bg-[#EEF4FF]',
    text: 'text-[#4169E1]',
    dot: 'bg-[#4169E1]',
    border: 'border-[#D5E2FF]',
  },
  extracting_information: {
    label: 'Extracting Info',
    bg: 'bg-[#EEF4FF]',
    text: 'text-[#4169E1]',
    dot: 'bg-[#4169E1]',
    border: 'border-[#D5E2FF]',
  },
  validating_information: {
    label: 'Validating',
    bg: 'bg-[#F3F0FF]',
    text: 'text-[#7657E8]',
    dot: 'bg-[#7657E8]',
    border: 'border-[#E2D9FF]',
  },
  ready_for_review: {
    label: 'Ready for Review',
    bg: 'bg-[#EEF4FF]',
    text: 'text-[#4169E1]',
    dot: 'bg-[#4169E1]',
    border: 'border-[#D5E2FF]',
  },
  needs_review: {
    label: 'Needs Review',
    bg: 'bg-amber-50',
    text: 'text-[#F79009]',
    dot: 'bg-[#F79009]',
    border: 'border-amber-200',
  },
  possible_duplicate: {
    label: 'Possible Duplicate',
    bg: 'bg-red-50',
    text: 'text-[#F04438]',
    dot: 'bg-[#F04438]',
    border: 'border-red-200',
  },
  reviewed: {
    label: 'Reviewed',
    bg: 'bg-emerald-50',
    text: 'text-[#12B76A]',
    dot: 'bg-[#12B76A]',
    border: 'border-emerald-200',
  },
  rejected: {
    label: 'Rejected',
    bg: 'bg-slate-100',
    text: 'text-[#667085]',
    dot: 'bg-[#667085]',
    border: 'border-[#E6EAF0]',
  },
  extraction_failed: {
    label: 'Extraction Failed',
    bg: 'bg-red-50',
    text: 'text-[#F04438]',
    dot: 'bg-[#F04438]',
    border: 'border-red-200',
  },
};

export const REVIEW_STATUS_CONFIG = {
  unreviewed: { label: 'Unreviewed', bg: 'bg-slate-100', text: 'text-[#667085]' },
  in_review: { label: 'In Review', bg: 'bg-[#EEF4FF]', text: 'text-[#4169E1]' },
  approved_for_entry: { label: 'Approved for Entry', bg: 'bg-emerald-50', text: 'text-[#12B76A]' },
  rejected: { label: 'Rejected', bg: 'bg-red-50', text: 'text-[#F04438]' },
};

export const EXCEPTION_CONFIG = {
  potential_duplicate: {
    label: 'Potential Duplicate',
    bg: 'bg-red-50',
    text: 'text-[#F04438]',
    border: 'border-red-200',
  },
  missing_information: {
    label: 'Missing Information',
    bg: 'bg-amber-50',
    text: 'text-[#F79009]',
    border: 'border-amber-200',
  },
  incorrect_total: {
    label: 'Incorrect Total',
    bg: 'bg-red-50',
    text: 'text-[#F04438]',
    border: 'border-red-200',
  },
  low_confidence: {
    label: 'Low Confidence',
    bg: 'bg-amber-50',
    text: 'text-[#F79009]',
    border: 'border-amber-200',
  },
  invalid_dates: {
    label: 'Invalid Dates',
    bg: 'bg-amber-50',
    text: 'text-[#F79009]',
    border: 'border-amber-200',
  },
};

export function extractApiError(err, fallback = 'An unexpected error occurred.') {
  const data = err?.response?.data;
  if (!data) return err?.message || fallback;
  if (typeof data === 'string') return data;
  if (data.detail) return data.detail;
  const firstKey = Object.keys(data)[0];
  if (firstKey) {
    const val = data[firstKey];
    if (Array.isArray(val)) return `${firstKey}: ${val[0]}`;
    if (typeof val === 'string') return `${firstKey}: ${val}`;
  }
  return fallback;
}
