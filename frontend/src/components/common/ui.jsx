import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect } from 'react';

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}) {
  const variants = {
    primary: 'bg-[#4169E1] text-white hover:bg-[#3558C8] shadow-xs',
    violet: 'bg-[#7657E8] text-white hover:bg-[#6445D6] shadow-xs',
    secondary: 'border border-[#E6EAF0] bg-white text-[#172B4D] hover:bg-[#F7F9FC]',
    danger: 'border border-red-200 bg-red-50 text-[#F04438] hover:bg-red-100',
    success: 'bg-[#12B76A] text-white hover:bg-emerald-700 shadow-xs',
    ghost: 'text-[#667085] hover:bg-[#EEF4FF] hover:text-[#4169E1]',
  };
  const sizes = {
    sm: 'min-h-8 px-2.5 py-1 text-xs',
    md: 'min-h-10 px-4 py-2 text-sm',
    lg: 'min-h-11 px-5 py-2.5 text-sm',
  };
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition focus:ring-2 focus:ring-[#4169E1]/25 focus:outline-none disabled:cursor-not-allowed disabled:opacity-55 ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({ title, subtitle, action, className = '', children }) {
  return (
    <section className={`rounded-xl border border-[#E6EAF0] bg-white shadow-[0_1px_2px_rgba(23,43,77,0.04)] ${className}`}>
      {(title || action) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EAF0] px-5 py-4">
          <div className="min-w-0">
            {title && <h2 className="truncate text-sm font-semibold text-[#172B4D]">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-[#667085]">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function Tabs({ tabs, activeTab, onChange, className = '' }) {
  return (
    <div
      role="tablist"
      className={`flex flex-wrap gap-1 rounded-xl border border-[#E6EAF0] bg-[#F7F9FC] p-1 ${className}`}
    >
      {tabs.map((tab) => {
        const active = tab.id === activeTab;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:flex-initial ${
              active
                ? 'bg-white text-[#4169E1] shadow-xs'
                : 'text-[#667085] hover:text-[#172B4D]'
            }`}
          >
            {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
            <span className="truncate">{tab.label}</span>
            {tab.badge !== undefined && tab.badge !== null && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                  active ? 'bg-[#EEF4FF] text-[#4169E1]' : 'bg-slate-200/70 text-[#172B4D]'
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Drawer({ open, title, subtitle, onClose, children, footer }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#172B4D]/25 backdrop-blur-[1px]"
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-[#E6EAF0] bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E6EAF0] px-5 py-4">
              <div className="min-w-0">
                <h3 className="truncate text-base font-semibold text-[#172B4D]">{title}</h3>
                {subtitle && <p className="mt-0.5 text-xs text-[#667085]">{subtitle}</p>}
              </div>
              <button
                type="button"
                aria-label="Close drawer"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[#667085] hover:bg-[#F7F9FC] hover:text-[#172B4D]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{children}</div>
            {footer && (
              <div className="border-t border-[#E6EAF0] px-5 py-3.5 pb-safe">{footer}</div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
