import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  CopyCheck,
  FileSearch,
  PlayCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

export function HeroSection({ onScrollTo, onEnterPlatform }) {
  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-[#E6EAF0] bg-white pt-12 pb-16 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-28"
    >
      {/* Subtle Light-Blue Radial Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[520px] bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,#EEF4FF_0%,rgba(255,255,255,0)_75%)]"
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left Copy */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6"
          >
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#4169E1]/20 bg-[#EEF4FF] px-3.5 py-1.5 text-xs font-semibold text-[#4169E1]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI Invoice Intelligence &amp; AP Verification</span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-[#172B4D] sm:text-4xl lg:text-[48px] lg:leading-[1.12]">
              Intelligent Invoice Processing.{' '}
              <span className="text-[#4169E1]">Complete Financial Control.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#667085] sm:text-lg">
              Transform your accounts payable workflow with AI-powered invoice extraction,
              intelligent validation, duplicate detection and human-controlled review.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={onEnterPlatform}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#4169E1] px-6 text-sm font-semibold text-white shadow-md shadow-[#4169E1]/20 transition-all hover:bg-[#3558C9] focus:ring-2 focus:ring-[#4169E1]/30 focus:outline-none"
              >
                Explore the Platform
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => onScrollTo('how-it-works')}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-[#E6EAF0] bg-white px-6 text-sm font-semibold text-[#172B4D] shadow-xs transition-all hover:border-[#4169E1]/40 hover:bg-[#F7F9FC] focus:ring-2 focus:ring-[#4169E1]/20 focus:outline-none"
              >
                <PlayCircle className="h-4 w-4 text-[#4169E1]" />
                See How It Works
              </button>
            </div>

            {/* Key Guarantees */}
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs font-medium text-[#667085]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#12B76A]" />
                PDF, JPG &amp; PNG Support
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#12B76A]" />
                Multi-Factor Duplicate Checks
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#12B76A]" />
                Human-Controlled Sign-Off
              </span>
            </div>
          </motion.div>

          {/* Right Product Preview Mockup */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="relative lg:col-span-6"
          >
            <div className="relative rounded-2xl border border-[#E6EAF0] bg-[#F7F9FC] p-3 shadow-xl shadow-[#172B4D]/5 sm:p-5">
              {/* Mockup Header */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6EAF0] bg-white px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#12B76A]" />
                  <span className="text-xs font-semibold text-[#172B4D]">
                    Verification Workspace
                  </span>
                </div>
                <span className="rounded-md bg-[#EEF4FF] px-2 py-0.5 text-[11px] font-medium text-[#4169E1]">
                  Illustrative Preview
                </span>
              </div>

              {/* Main Card Body */}
              <div className="grid gap-3 sm:grid-cols-12">
                {/* Left Mini Invoice */}
                <div className="rounded-xl border border-[#E6EAF0] bg-white p-4 sm:col-span-5">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#172B4D]">
                      <FileSearch className="h-3.5 w-3.5 text-[#4169E1]" />
                      Source Document
                    </span>
                    <span className="text-[11px] font-medium text-[#667085]">PDF · Page 1</span>
                  </div>
                  <div className="space-y-2 rounded-lg border border-dashed border-[#E6EAF0] bg-[#F7F9FC] p-3">
                    <div className="text-[11px] font-bold text-[#172B4D]">
                      ABC Office Supplies Ltd.
                    </div>
                    <div className="h-2 w-3/4 rounded bg-[#E6EAF0]" />
                    <div className="pt-1 text-[10px] text-[#667085]">
                      Invoice #: <span className="font-semibold text-[#172B4D]">INV-2026-001</span>
                    </div>
                    <div className="text-[10px] text-[#667085]">
                      PO #: <span className="font-semibold text-[#172B4D]">PO-2026-105</span>
                    </div>
                    <div className="mt-2 border-t border-[#E6EAF0] pt-2 flex items-center justify-between text-[11px] font-semibold text-[#172B4D]">
                      <span>Grand Total</span>
                      <span className="tabular-nums">$579.00</span>
                    </div>
                  </div>
                </div>

                {/* Right Validation & Status Cards */}
                <div className="space-y-3 sm:col-span-7">
                  <div className="rounded-xl border border-[#E6EAF0] bg-white p-4">
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#172B4D]">
                        Extracted &amp; Validated Fields
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-[#12B76A]">
                        <CheckCircle2 className="h-3 w-3" />
                        Ready for Review
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg bg-[#F7F9FC] p-2">
                        <div className="text-[10px] text-[#667085]">Vendor Identity</div>
                        <div className="truncate font-semibold text-[#172B4D]">
                          ABC Office Supplies
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#F7F9FC] p-2">
                        <div className="text-[10px] text-[#667085]">Invoice Date</div>
                        <div className="font-semibold text-[#172B4D] tabular-nums">15/12/2026</div>
                      </div>
                      <div className="rounded-lg bg-[#F7F9FC] p-2">
                        <div className="text-[10px] text-[#667085]">Due Date</div>
                        <div className="font-semibold text-[#172B4D] tabular-nums">14/01/2027</div>
                      </div>
                      <div className="rounded-lg bg-[#F7F9FC] p-2">
                        <div className="text-[10px] text-[#667085]">Math Check</div>
                        <div className="font-semibold text-[#12B76A]">Subtotal + Tax = Total</div>
                      </div>
                    </div>
                  </div>

                  {/* Floating Validation Indicators */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <motion.div
                      animate={{ y: [0, -3, 0] }}
                      transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                      className="rounded-xl border border-[#E6EAF0] bg-white p-3 shadow-xs"
                    >
                      <div className="flex items-center gap-2">
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EEF4FF] text-[#4169E1]">
                          <CopyCheck className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="text-[11px] font-semibold text-[#172B4D]">
                            Duplicate Check
                          </div>
                          <div className="text-[10px] text-[#12B76A]">SHA-256 + Vendor Clear</div>
                        </div>
                      </div>
                    </motion.div>

                    <motion.div
                      animate={{ y: [0, 3, 0] }}
                      transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                      className="rounded-xl border border-[#E6EAF0] bg-white p-3 shadow-xs"
                    >
                      <div className="flex items-center gap-2">
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#7657E8]/10 text-[#7657E8]">
                          <ShieldCheck className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="text-[11px] font-semibold text-[#172B4D]">
                            Human Control
                          </div>
                          <div className="text-[10px] text-[#667085]">Staff sign-off required</div>
                        </div>
                      </div>
                    </motion.div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
