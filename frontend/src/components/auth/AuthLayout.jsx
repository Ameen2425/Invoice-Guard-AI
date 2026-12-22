import { motion } from 'framer-motion';
import { CheckCircle2, FileCheck2, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';

const HIGHLIGHTS = [
  { icon: Sparkles, text: 'AI-powered invoice extraction' },
  { icon: FileCheck2, text: 'Intelligent validation' },
  { icon: ShieldCheck, text: 'Duplicate and anomaly detection' },
  { icon: UserCheck, text: 'Human-controlled review' },
];

export function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#172B4D] lg:grid lg:grid-cols-12">
      {/* LEFT SIDE: Soft Light-Blue Enterprise Branding & Illustration */}
      <div className="relative hidden overflow-hidden border-r border-[#E6EAF0] bg-[#EEF4FF] p-10 lg:col-span-6 lg:flex lg:flex-col lg:justify-between xl:p-14">
        {/* Subtle decorative geometric light circles */}
        <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-[#4169E1]/8" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[#7657E8]/8" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#4169E1] text-white shadow-sm">
            <ShieldCheck className="h-5.5 w-5.5" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-[#172B4D]">InvoiceGuard AI</span>
            <p className="text-xs font-medium text-[#667085]">Enterprise AP Verification Platform</p>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="relative z-10 my-8 max-w-xl space-y-6"
        >
          <div>
            <span className="inline-flex items-center rounded-full border border-[#D5E2FF] bg-white px-3 py-1 text-xs font-semibold text-[#4169E1]">
              Accounts Payable Automation
            </span>
            <h1 className="mt-4 text-3xl leading-tight font-bold tracking-tight text-[#172B4D] xl:text-4xl">
              Smarter Invoice Processing. Better Financial Control.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#667085]">
              Automate PDF &amp; scanned invoice capture, catch duplicates and total mismatches before
              payment entry, and keep every final approval under finance team control.
            </p>
          </div>

          {/* Crisp Light-Theme Invoice Verification Illustration */}
          <div className="rounded-2xl border border-[#E6EAF0] bg-white p-5 shadow-[0_8px_24px_rgba(23,43,77,0.06)]">
            <div className="flex items-center justify-between border-b border-[#E6EAF0] pb-3">
              <div className="flex items-center gap-2">
                <div className="h-2.5 w-2.5 rounded-full bg-[#12B76A]" />
                <span className="text-xs font-semibold text-[#172B4D]">INV-2026-001 · ABC Office Supplies</span>
              </div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#12B76A]">
                Verified Match
              </span>
            </div>
            <div className="mt-3.5 grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg bg-[#F7F9FC] p-2.5">
                <p className="text-[11px] text-[#667085]">Extracted Total</p>
                <p className="mt-0.5 font-bold text-[#172B4D] tabular-nums">$1,080.00</p>
              </div>
              <div className="rounded-lg bg-[#F7F9FC] p-2.5">
                <p className="text-[11px] text-[#667085]">3-Way PO Match</p>
                <p className="mt-0.5 font-bold text-[#4169E1]">PO-2026-105</p>
              </div>
              <div className="rounded-lg bg-[#F7F9FC] p-2.5">
                <p className="text-[11px] text-[#667085]">Risk Score</p>
                <p className="mt-0.5 font-bold text-[#12B76A] tabular-nums">0 / 100 Low</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.text}
                  className="flex items-center gap-2.5 rounded-xl border border-[#E6EAF0] bg-white/90 px-3.5 py-2.5"
                >
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EEF4FF] text-[#4169E1]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-medium text-[#172B4D]">{item.text}</span>
                </div>
              );
            })}
          </div>
        </motion.div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-[#667085]">
          <CheckCircle2 className="h-4 w-4 text-[#12B76A]" />
          <span>Role-based access, JWT session security &amp; human-approved disbursements</span>
        </div>
      </div>

      {/* RIGHT SIDE: Clean White Auth Card */}
      <div className="flex min-h-screen flex-col justify-center px-4 py-8 sm:px-8 lg:col-span-6 lg:px-12 xl:px-20">
        <div className="mx-auto w-full max-w-md">
          {/* Mobile Brand Header */}
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4169E1] text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-bold text-[#172B4D]">InvoiceGuard AI</p>
              <p className="text-[11px] text-[#667085]">Smarter Invoice Processing</p>
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="rounded-2xl border border-[#E6EAF0] bg-white p-6 shadow-[0_4px_20px_rgba(23,43,77,0.05)] sm:p-8"
          >
            <div className="mb-6">
              <h2 className="text-xl font-bold tracking-tight text-[#172B4D] sm:text-2xl">{title}</h2>
              {subtitle && <p className="mt-1 text-sm text-[#667085]">{subtitle}</p>}
            </div>
            {children}
          </motion.div>
        </div>
      </div>
    </div>
  );
}
