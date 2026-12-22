import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  UploadCloud,
} from 'lucide-react';
import { useState } from 'react';

const SHOWCASE_TABS = [
  {
    id: 'dashboard',
    label: 'Enterprise Dashboard',
    icon: LayoutDashboard,
    title: 'Real-Time Accounts Payable Operations',
    description:
      'Monitor total invoices, processed approvals, pending review queues, potential duplicates, and monthly volume trends directly from your database.',
    screenshot: '/screenshots/01-dashboard.png',
    highlights: ['Live database KPIs', 'Status distribution', 'Recent activity feed'],
  },
  {
    id: 'upload',
    label: 'Invoice Upload',
    icon: UploadCloud,
    title: 'Validated Multi-Format Document Ingestion',
    description:
      'Drag-and-drop PDF, JPG, and PNG invoices with file type, size, and magic-byte validation plus honest stage-by-stage processing feedback.',
    screenshot: '/screenshots/02-upload-invoice.png',
    highlights: ['PDF, JPG & PNG support', 'Batch upload ready', 'Live stage tracking'],
  },
  {
    id: 'invoices',
    label: 'Invoice Management',
    icon: FileText,
    title: 'Searchable & Filterable Invoice Ledger',
    description:
      'Filter supplier invoices by status, date range, amount, or vendor, inspect warnings inline, and download original source files securely.',
    screenshot: '/screenshots/04-all-invoices.png',
    highlights: ['Advanced filters', 'Review status tracking', 'Original file download'],
  },
  {
    id: 'review',
    label: 'Invoice Review Workspace',
    icon: ClipboardCheck,
    title: 'Side-by-Side Document Verification',
    description:
      'Compare the original PDF or image page viewer against extracted vendor, date, line-item, and financial fields with confidence badges and edit history.',
    screenshot: null,
    highlights: ['Zoom & page navigation', 'Confidence indicators', 'Approve or reject with reason'],
  },
  {
    id: 'exceptions',
    label: 'Exception Management',
    icon: AlertTriangle,
    title: 'Automated Anomaly & Blurry Scan Escalation',
    description:
      'Surface exact SHA-256 duplicates, mathematical total mismatches, missing due dates, and low-clarity scans for targeted human resolution.',
    screenshot: '/screenshots/07-blurry-scan.png',
    highlights: ['Duplicate comparison', 'Financial variance alerts', 'Scan sharpness checks'],
  },
  {
    id: 'analytics',
    label: 'Analytics & Vendors',
    icon: BarChart3,
    title: 'Vendor Spend & Processing Intelligence',
    description:
      'Track vendor-wise expenditure, exception resolution rates, extraction latency, and monthly invoice trends using responsive Recharts visualizations.',
    screenshot: '/screenshots/08-analytics.png',
    highlights: ['Vendor spend breakdown', 'Exception statistics', 'Exportable reports'],
  },
];

export function ProductShowcaseSection() {
  const [activeId, setActiveId] = useState('dashboard');
  const activeTab = SHOWCASE_TABS.find((t) => t.id === activeId) || SHOWCASE_TABS[0];

  return (
    <section id="showcase" className="border-b border-[#E6EAF0] bg-[#F7F9FC] py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex rounded-full border border-[#4169E1]/20 bg-[#EEF4FF] px-3 py-1 text-xs font-semibold text-[#4169E1]">
            Platform Showcase
          </span>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#172B4D] sm:text-3xl lg:text-4xl">
            Built for Real Accounts Payable Teams
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#667085] sm:text-base">
            Explore every workspace inside InvoiceGuard AI—from document ingestion and OCR
            extraction to side-by-side human verification and analytics.
          </p>
        </div>

        {/* Interactive Tabs */}
        <div className="mt-10 flex flex-wrap justify-center gap-2">
          {SHOWCASE_TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = tab.id === activeId;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveId(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all sm:text-sm ${
                  selected
                    ? 'bg-[#4169E1] text-white shadow-sm shadow-[#4169E1]/25'
                    : 'border border-[#E6EAF0] bg-white text-[#667085] hover:border-[#4169E1]/30 hover:text-[#172B4D]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Showcase Frame */}
        <div className="mt-8 rounded-2xl border border-[#E6EAF0] bg-white p-4 shadow-lg shadow-[#172B4D]/5 sm:p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
            >
              <div className="mb-5 flex flex-col justify-between gap-4 border-b border-[#E6EAF0] pb-5 lg:flex-row lg:items-center">
                <div>
                  <h3 className="text-lg font-bold text-[#172B4D] sm:text-xl">
                    {activeTab.title}
                  </h3>
                  <p className="mt-1 max-w-2xl text-sm text-[#667085]">{activeTab.description}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {activeTab.highlights.map((item) => (
                    <span
                      key={item}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6EAF0] bg-[#F7F9FC] px-3 py-1.5 text-xs font-medium text-[#172B4D]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#12B76A]" />
                      {item}
                    </span>
                  ))}
                </div>
              </div>

              {activeTab.screenshot ? (
                <div className="overflow-hidden rounded-xl border border-[#E6EAF0] bg-[#F7F9FC]">
                  <img
                    src={activeTab.screenshot}
                    alt={`${activeTab.label} preview`}
                    className="h-auto w-full object-cover object-top"
                    loading="lazy"
                  />
                </div>
              ) : (
                /* Illustrative Split-Screen Review Workspace Mockup */
                <div className="grid gap-4 rounded-xl border border-[#E6EAF0] bg-[#F7F9FC] p-4 lg:grid-cols-12">
                  <div className="rounded-xl border border-[#E6EAF0] bg-white p-4 lg:col-span-6">
                    <div className="mb-3 flex items-center justify-between border-b border-[#E6EAF0] pb-2.5 text-xs font-semibold text-[#172B4D]">
                      <span>Original Document Viewer</span>
                      <span className="text-[#667085]">Page 1 / 1 · 100%</span>
                    </div>
                    <div className="space-y-3 rounded-lg border border-dashed border-[#E6EAF0] bg-[#F7F9FC] p-5 text-xs text-[#667085]">
                      <div className="flex justify-between font-bold text-[#172B4D]">
                        <span>Northstar Office Supplies Ltd.</span>
                        <span>INVOICE</span>
                      </div>
                      <div>Tax ID: GB987654321 · PO: PO-2026-114</div>
                      <div className="border-t border-[#E6EAF0] pt-3 space-y-1.5">
                        <div className="flex justify-between">
                          <span>Subtotal</span>
                          <span className="tabular-nums font-medium text-[#172B4D]">£482.50</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Tax (20%)</span>
                          <span className="tabular-nums font-medium text-[#172B4D]">£96.50</span>
                        </div>
                        <div className="flex justify-between border-t border-[#E6EAF0] pt-1.5 font-bold text-[#172B4D]">
                          <span>Calculated Total</span>
                          <span className="tabular-nums">£579.00</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E6EAF0] bg-white p-4 lg:col-span-6">
                    <div className="mb-3 flex items-center justify-between border-b border-[#E6EAF0] pb-2.5 text-xs font-semibold text-[#172B4D]">
                      <span>Extracted Fields &amp; Human Review</span>
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#F79009]">
                        1 Financial Warning
                      </span>
                    </div>
                    <div className="space-y-2.5 text-xs">
                      <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-[#172B4D]">
                        <div className="font-semibold text-[#F79009]">
                          Incorrect Total Detected
                        </div>
                        <div className="mt-0.5 text-[#667085]">
                          Printed total (£650.00) differs from calculated total (£579.00) by £71.00.
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="rounded-lg border border-[#E6EAF0] p-2.5">
                          <div className="text-[10px] text-[#667085]">Invoice Number</div>
                          <div className="font-semibold text-[#172B4D]">NS-2026-014</div>
                        </div>
                        <div className="rounded-lg border border-[#E6EAF0] p-2.5">
                          <div className="text-[10px] text-[#667085]">Due Date</div>
                          <div className="font-semibold text-[#172B4D]">17/01/2027</div>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-2">
                        <span className="rounded-lg bg-[#4169E1] px-3 py-1.5 font-semibold text-white">
                          Save &amp; Revalidate
                        </span>
                        <span className="rounded-lg border border-[#E6EAF0] bg-white px-3 py-1.5 font-semibold text-[#172B4D]">
                          Reject with Reason
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
