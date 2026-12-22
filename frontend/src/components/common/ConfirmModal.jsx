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
      ? 'bg-[#F04438] hover:bg-red-700 text-white'
      : 'bg-[#4169E1] hover:bg-[#3558C8] text-white';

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
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#E6EAF0] bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    variant === 'danger' ? 'bg-red-50 text-[#F04438]' : 'bg-[#EEF4FF] text-[#4169E1]'
                  }`}
                >
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 id="modal-title" className="text-base font-semibold text-[#172B4D]">
                    {title}
                  </h3>
                  {description && (
                    <p className="mt-1 text-sm leading-relaxed text-[#667085]">{description}</p>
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
                <label className="mb-1.5 block text-xs font-medium text-[#172B4D]">
                  {inputLabel} <span className="text-[#F04438]">*</span>
                </label>
                <textarea
                  rows={3}
                  value={textValue}
                  onChange={(e) => {
                    setTextValue(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder={inputPlaceholder}
                  className="w-full rounded-lg border border-[#E6EAF0] px-3 py-2 text-sm text-[#172B4D] placeholder:text-slate-400 focus:border-[#4169E1] focus:ring-2 focus:ring-[#4169E1]/15 focus:outline-none"
                />
                {error && <p className="mt-1 text-xs text-[#F04438]">{error}</p>}
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#E6EAF0] bg-white px-4 py-2 text-sm font-medium text-[#172B4D] hover:bg-slate-50 disabled:opacity-50"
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
