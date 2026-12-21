import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, X } from 'lucide-react';
import { useEffect, useState } from 'react';

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  requireTextInput = false,
  inputLabel = 'Reason',
  inputPlaceholder = 'Enter reason...',
  loading = false,
  onConfirm,
  onClose,
}) {
  const [textValue, setTextValue] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setTextValue('');
      setError('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, loading, onClose]);

  const handleConfirm = () => {
    if (requireTextInput && !textValue.trim()) {
      setError(`${inputLabel} is required.`);
      return;
    }
    onConfirm(textValue.trim());
  };

  const confirmStyles =
    variant === 'danger'
      ? 'bg-[#DC2626] hover:bg-red-700 text-white'
      : 'bg-[#4F46E5] hover:bg-[#4338CA] text-white';

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !loading && onClose()}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.15 }}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    variant === 'danger' ? 'bg-red-50 text-[#DC2626]' : 'bg-indigo-50 text-[#4F46E5]'
                  }`}
                >
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 id="modal-title" className="text-base font-semibold text-[#111827]">
                    {title}
                  </h3>
                  {description && (
                    <p className="mt-1 text-sm leading-relaxed text-[#64748B]">{description}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={onClose}
                disabled={loading}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {requireTextInput && (
              <div className="mt-4">
                <label className="mb-1.5 block text-xs font-medium text-[#111827]">
                  {inputLabel} <span className="text-[#DC2626]">*</span>
                </label>
                <textarea
                  rows={3}
                  value={textValue}
                  onChange={(e) => {
                    setTextValue(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder={inputPlaceholder}
                  className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-[#111827] placeholder:text-slate-400 focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15 focus:outline-none"
                />
                {error && <p className="mt-1 text-xs text-[#DC2626]">{error}</p>}
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-medium text-[#111827] hover:bg-slate-50 disabled:opacity-50"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={loading}
                className={`inline-flex min-h-10 items-center justify-center rounded-lg px-4 py-2 text-sm font-medium shadow-xs transition disabled:opacity-60 ${confirmStyles}`}
              >
                {loading ? 'Processing...' : confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
