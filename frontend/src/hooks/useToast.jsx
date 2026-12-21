import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { createContext, useCallback, useContext, useState } from 'react';

const ToastContext = createContext(null);

const VARIANTS = {
  success: {
    icon: CheckCircle2,
    border: 'border-emerald-200',
    iconColor: 'text-[#16A34A]',
    bg: 'bg-white',
  },
  error: {
    icon: XCircle,
    border: 'border-red-200',
    iconColor: 'text-[#DC2626]',
    bg: 'bg-white',
  },
  warning: {
    icon: AlertTriangle,
    border: 'border-amber-200',
    iconColor: 'text-[#D97706]',
    bg: 'bg-white',
  },
  info: {
    icon: Info,
    border: 'border-indigo-200',
    iconColor: 'text-[#4F46E5]',
    bg: 'bg-white',
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    ({ title, message, type = 'info', duration = 4500 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-4), { id, title, message, type }]);
      if (duration > 0) {
        setTimeout(() => dismiss(id), duration);
      }
      return id;
    },
    [dismiss]
  );

  const toast = {
    success: (title, message) => push({ title, message, type: 'success' }),
    error: (title, message) => push({ title, message, type: 'error', duration: 6000 }),
    warning: (title, message) => push({ title, message, type: 'warning', duration: 5500 }),
    info: (title, message) => push({ title, message, type: 'info' }),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2 pl-4 sm:right-6 sm:bottom-6"
      >
        <AnimatePresence>
          {toasts.map((t) => {
            const style = VARIANTS[t.type] || VARIANTS.info;
            const Icon = style.icon;
            return (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.97 }}
                transition={{ duration: 0.16 }}
                className={`pointer-events-auto flex items-start gap-3 rounded-xl border ${style.border} ${style.bg} p-3.5 shadow-lg shadow-slate-900/5`}
              >
                <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${style.iconColor}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#111827]">{t.title}</p>
                  {t.message && <p className="mt-0.5 text-xs leading-relaxed text-[#64748B]">{t.message}</p>}
                </div>
                <button
                  type="button"
                  aria-label="Dismiss notification"
                  onClick={() => dismiss(t.id)}
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
