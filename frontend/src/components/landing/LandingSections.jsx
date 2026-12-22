import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  CopyCheck,
  FileSearch,
  History,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  UserCheck,
  X,
} from 'lucide-react';
import { useState } from 'react';

const TRUST_HIGHLIGHTS = [
  {
    icon: FileSearch,
    title: 'AI-Powered Extraction',
    desc: 'Structured capture of vendor, date, PO, and line-item data.',
  },
  {
    icon: ShieldAlert,
    title: 'Intelligent Validation',
    desc: 'Automated checks for missing fields and date inconsistencies.',
  },
  {
    icon: CopyCheck,
    title: 'Duplicate Detection',
    desc: 'SHA-256 file matching plus normalized vendor and amount checks.',
  },
  {
    icon: Calculator,
    title: 'Financial Accuracy Checks',
    desc: 'Independent verification of subtotals, taxes, discounts, and totals.',
  },
  {
    icon: UserCheck,
    title: 'Human-in-the-Loop Review',
    desc: 'Finance teams retain full control over edits, approvals, and rejections.',
  },
  {
    icon: BarChart3,
    title: 'Invoice Analytics',
    desc: 'Live visibility into spending, pending queues, and exception trends.',
  },
];

const FEATURES = [
  {
    icon: FileSearch,
    title: 'AI Invoice Extraction',
    desc: 'Extract structured information from PDF and image invoices, preserving field-level confidence scores and source evidence.',
    accent: 'text-[#4169E1] bg-[#EEF4FF]',
  },
  {
    icon: ShieldAlert,
    title: 'Intelligent Validation',
    desc: 'Check invoice totals, missing required information, date inconsistencies, and extraction anomalies before entry.',
    accent: 'text-[#7657E8] bg-[#7657E8]/10',
  },
  {
    icon: CopyCheck,
    title: 'Duplicate Detection',
    desc: 'Identify exact duplicate files via SHA-256 checksums and potential invoice duplicates using normalized vendor, number, and amount.',
    accent: 'text-[#4169E1] bg-[#EEF4FF]',
  },
  {
    icon: Calculator,
    title: 'Financial Verification',
    desc: 'Compare subtotal, tax, shipping, discount, and line-item calculations against printed totals to catch mismatches early.',
    accent: 'text-[#12B76A] bg-emerald-50',
  },
  {
    icon: ClipboardCheck,
    title: 'Human Review',
    desc: 'Give finance teams full control over inspecting original documents side by side, editing extracted fields, and rejecting flagged invoices.',
    accent: 'text-[#7657E8] bg-[#7657E8]/10',
  },
  {
    icon: BarChart3,
    title: 'Analytics',
    desc: 'Visualize invoice processing volume, exception statistics, vendor spend, and pending review queues from real database records.',
    accent: 'text-[#4169E1] bg-[#EEF4FF]',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    icon: UploadCloud,
    title: 'Upload',
    desc: 'Upload PDF, JPG, or PNG supplier invoices with file-type, size, and magic-byte validation.',
  },
  {
    step: '02',
    icon: Sparkles,
    title: 'Extract',
    desc: 'Extract structured vendor, header, financial, and line-item fields using document processing and OCR.',
  },
  {
    step: '03',
    icon: ShieldAlert,
    title: 'Validate',
    desc: 'Check financial totals, missing fields, duplicate matches, scan clarity, and date anomalies.',
  },
  {
    step: '04',
    icon: UserCheck,
    title: 'Review',
    desc: 'Allow authorized finance staff to inspect evidence, resolve exceptions, and make final decisions.',
  },
];

const COMPARISON_BENEFITS = [
  'Reduced manual data entry across supplier PDFs and scanned images',
  'Faster invoice processing from upload to structured verification',
  'Earlier identification of mathematical discrepancies and missing fields',
  'Improved duplicate detection beyond invoice number alone',
  'Better document visibility with side-by-side original file previews',
  'More consistent review workflows with auditable exception resolution',
  'Human-controlled financial decisions—never automatic bank payments',
];

const SECURITY_ITEMS = [
  {
    icon: UserCheck,
    title: 'Role-Based Access',
    desc: 'Distinct AP Clerk, Reviewer, and Admin permissions enforce separation of duties.',
  },
  {
    icon: Lock,
    title: 'Secure Document Handling',
    desc: 'Uploaded invoices are stored behind authenticated endpoints with strict download authorization.',
  },
  {
    icon: History,
    title: 'Validation History',
    desc: 'Every edit, re-validation, and exception resolution is recorded with timestamps and user attribution.',
  },
  {
    icon: ClipboardCheck,
    title: 'Controlled Review Workflow',
    desc: 'Flagged invoices remain in review until authorized staff approve for entry or reject with a reason.',
  },
  {
    icon: ShieldCheck,
    title: 'Permission-Based Access',
    desc: 'Administrative configuration and user role management are restricted to privileged accounts.',
  },
  {
    icon: FileSearch,
    title: 'Auditability',
    desc: 'Review history and audit logs preserve who changed what and when across the invoice lifecycle.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'What is InvoiceGuard AI?',
    a: 'InvoiceGuard AI is an accounts payable invoice processing and verification platform that automates structured field extraction, financial validation, and duplicate detection while keeping final review and approval under human control.',
  },
  {
    q: 'What types of invoices can it process?',
    a: 'It processes supplier invoices in PDF, JPG, and PNG formats—supporting both native digital PDFs and scanned image documents.',
  },
  {
    q: 'How does AI extraction work?',
    a: 'The modular extraction pipeline uses PyMuPDF for digital PDFs and RapidOCR with OpenCV sharpness analysis for scanned documents, with optional Google Gemini or OpenAI vision provider support configured via environment variables.',
  },
  {
    q: 'How does duplicate detection work?',
    a: 'Duplicate detection checks both exact SHA-256 file checksums and multi-factor business matching across normalized vendor identity, invoice number, and invoice amount—never relying on invoice number alone.',
  },
  {
    q: 'Can users correct extracted information?',
    a: 'Yes. In the split-screen Invoice Review workspace, authorized staff can edit vendor, date, financial, and line-item fields, save changes, and automatically trigger re-validation.',
  },
  {
    q: 'How does invoice validation work?',
    a: 'The validation engine checks required fields, financial math (Subtotal + Tax + Shipping - Discount = Grand Total), date consistency, extraction confidence, scan sharpness, and duplicate records, explaining every warning clearly.',
  },
  {
    q: 'Does the platform automatically approve payments?',
    a: 'No. InvoiceGuard AI never automatically authorizes or triggers bank payments. Human reviewers must explicitly inspect and sign off on invoices.',
  },
  {
    q: 'Who can use InvoiceGuard AI?',
    a: 'Accounts payable clerks, finance reviewers, procurement teams, and municipal or enterprise finance departments looking to standardize invoice verification.',
  },
];

export function TrustAndFeaturesSection() {
  return (
    <>
      {/* Trust & Value Summary */}
      <section id="product" className="border-b border-[#E6EAF0] bg-[#F7F9FC] py-14 sm:py-18">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TRUST_HIGHLIGHTS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.3, delay: idx * 0.04 }}
                  className="flex items-start gap-3.5 rounded-2xl border border-[#E6EAF0] bg-white p-5 shadow-xs"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF4FF] text-[#4169E1]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#172B4D]">{item.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#667085]">{item.desc}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Detailed Features Section */}
      <section id="features" className="border-b border-[#E6EAF0] bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex rounded-full border border-[#4169E1]/20 bg-[#EEF4FF] px-3 py-1 text-xs font-semibold text-[#4169E1]">
              Core Capabilities
            </span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#172B4D] sm:text-3xl lg:text-4xl">
              Everything Required for Accurate Invoice Verification
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#667085] sm:text-base">
              Purpose-built modules that automate extraction and catch financial anomalies before
              invoices reach your payment system.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <motion.div
                  key={feat.title}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.35, delay: idx * 0.05 }}
                  whileHover={{ y: -3 }}
                  className="group rounded-2xl border border-[#E6EAF0] bg-white p-6 shadow-xs transition-all hover:border-[#4169E1]/35 hover:shadow-md"
                >
                  <div
                    className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl ${feat.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-[#172B4D]">{feat.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#667085]">{feat.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="border-b border-[#E6EAF0] bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex rounded-full border border-[#7657E8]/20 bg-[#7657E8]/10 px-3 py-1 text-xs font-semibold text-[#7657E8]">
            How It Works
          </span>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#172B4D] sm:text-3xl lg:text-4xl">
            From Raw Document to Verified Record in Four Steps
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#667085] sm:text-base">
            A transparent pipeline that separates automated extraction from human financial
            sign-off.
          </p>
        </div>

        <div className="relative mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {/* Desktop Connecting Line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-11 right-12 left-12 hidden h-0.5 bg-[#E6EAF0] lg:block"
          />

          {WORKFLOW_STEPS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: idx * 0.08 }}
                className="relative rounded-2xl border border-[#E6EAF0] bg-white p-6 shadow-xs"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="relative z-10 flex h-11 w-11 items-center justify-center rounded-xl bg-[#4169E1] text-white shadow-sm shadow-[#4169E1]/25">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-bold tracking-wider text-[#667085]">
                    STEP {item.step}
                  </span>
                </div>
                <h3 className="text-base font-bold text-[#172B4D]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#667085]">{item.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function WhyAndSecuritySection() {
  return (
    <>
      {/* Why InvoiceGuard AI */}
      <section id="solutions" className="border-b border-[#E6EAF0] bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <span className="inline-flex rounded-full border border-[#4169E1]/20 bg-[#EEF4FF] px-3 py-1 text-xs font-semibold text-[#4169E1]">
                Why InvoiceGuard AI
              </span>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#172B4D] sm:text-3xl">
                Replace Manual Re-Keying with Structured Verification
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#667085] sm:text-base">
                Manual accounts payable entry leaves teams vulnerable to unnoticed typos, duplicate
                submissions, and inconsistent reviews. InvoiceGuard AI brings structure to every
                stage.
              </p>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-[#E6EAF0] bg-[#F7F9FC] p-5 sm:p-6">
                <div className="mb-4 grid grid-cols-12 gap-3 border-b border-[#E6EAF0] pb-3 text-xs font-bold tracking-wide text-[#667085] uppercase">
                  <div className="col-span-6">AP Capability</div>
                  <div className="col-span-3 text-center">Manual Process</div>
                  <div className="col-span-3 text-center text-[#4169E1]">InvoiceGuard AI</div>
                </div>
                <div className="space-y-3">
                  {COMPARISON_BENEFITS.map((benefit) => (
                    <div
                      key={benefit}
                      className="grid grid-cols-12 items-center gap-3 rounded-xl border border-[#E6EAF0] bg-white px-4 py-3 text-xs sm:text-sm"
                    >
                      <div className="col-span-8 font-medium text-[#172B4D] sm:col-span-6">
                        {benefit}
                      </div>
                      <div className="col-span-2 flex justify-center sm:col-span-3">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-red-50 text-[#F04438]">
                          <X className="h-3.5 w-3.5" />
                        </span>
                      </div>
                      <div className="col-span-2 flex justify-center sm:col-span-3">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-50 text-[#12B76A]">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Security & Control */}
      <section id="about" className="border-b border-[#E6EAF0] bg-[#F7F9FC] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex rounded-full border border-[#4169E1]/20 bg-[#EEF4FF] px-3 py-1 text-xs font-semibold text-[#4169E1]">
              Security &amp; Control
            </span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#172B4D] sm:text-3xl lg:text-4xl">
              Built Around Governance and Human Oversight
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#667085] sm:text-base">
              Every document, validation rule, and review decision is protected by role-based
              permissions and traceable history.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {SECURITY_ITEMS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.3, delay: idx * 0.04 }}
                  className="rounded-2xl border border-[#E6EAF0] bg-white p-6 shadow-xs"
                >
                  <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF4FF] text-[#4169E1]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-bold text-[#172B4D] sm:text-base">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#667085]">{item.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}

export function FAQAndCTASection({ onScrollTo }) {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <>
      {/* FAQ Section */}
      <section id="faq" className="border-b border-[#E6EAF0] bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="inline-flex rounded-full border border-[#4169E1]/20 bg-[#EEF4FF] px-3 py-1 text-xs font-semibold text-[#4169E1]">
              FAQ
            </span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#172B4D] sm:text-3xl">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="mt-10 space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-2xl border border-[#E6EAF0] bg-white transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-[#172B4D] transition-colors hover:bg-[#F7F9FC] sm:text-base"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#667085] transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#4169E1]' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="border-t border-[#E6EAF0] px-5 py-4 text-sm leading-relaxed text-[#667085]">
                          {item.a}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final CTA & Contact Section */}
      <section id="contact" className="bg-[#EEF4FF] py-16 sm:py-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-[#4169E1]/15 bg-white p-8 text-center shadow-lg shadow-[#4169E1]/5 sm:p-12">
            <h2 className="text-2xl font-bold tracking-tight text-[#172B4D] sm:text-3xl lg:text-4xl">
              Bring Intelligence to Every Invoice.
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-[#667085] sm:text-base">
              Make invoice processing more organized, transparent and reliable with InvoiceGuard AI.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => onScrollTo('showcase')}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#4169E1] px-6 text-sm font-semibold text-white shadow-md shadow-[#4169E1]/20 transition-all hover:bg-[#3558C9]"
              >
                Explore InvoiceGuard AI
                <ArrowRight className="h-4 w-4" />
              </button>
              <a
                href="mailto:contact@invoiceguard.local"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-[#E6EAF0] bg-white px-6 text-sm font-semibold text-[#172B4D] transition-colors hover:bg-[#F7F9FC]"
              >
                <Mail className="h-4 w-4 text-[#4169E1]" />
                contact@invoiceguard.local
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export function LandingFooter({ onScrollTo }) {
  const [legalModal, setLegalModal] = useState(null);

  return (
    <footer className="border-t border-[#E6EAF0] bg-white py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4169E1] text-white">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <span className="text-sm font-bold text-[#172B4D]">
                InvoiceGuard <span className="text-[#4169E1]">AI</span>
              </span>
            </div>
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#667085] sm:text-sm">
              Enterprise accounts payable intelligence for automated invoice extraction, financial
              validation, duplicate detection, and human-controlled review.
            </p>
          </div>

          <div className="lg:col-span-2">
            <div className="text-xs font-bold tracking-wide text-[#172B4D] uppercase">Product</div>
            <ul className="mt-3 space-y-2 text-sm text-[#667085]">
              <li>
                <button type="button" onClick={() => onScrollTo('showcase')} className="hover:text-[#172B4D]">
                  Product Showcase
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onScrollTo('features')} className="hover:text-[#172B4D]">
                  Features
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onScrollTo('how-it-works')} className="hover:text-[#172B4D]">
                  How It Works
                </button>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-2">
            <div className="text-xs font-bold tracking-wide text-[#172B4D] uppercase">Company</div>
            <ul className="mt-3 space-y-2 text-sm text-[#667085]">
              <li>
                <button type="button" onClick={() => onScrollTo('about')} className="hover:text-[#172B4D]">
                  About &amp; Security
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onScrollTo('faq')} className="hover:text-[#172B4D]">
                  FAQ
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onScrollTo('contact')} className="hover:text-[#172B4D]">
                  Contact
                </button>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3">
            <div className="text-xs font-bold tracking-wide text-[#172B4D] uppercase">Legal</div>
            <ul className="mt-3 space-y-2 text-sm text-[#667085]">
              <li>
                <button
                  type="button"
                  onClick={() => setLegalModal('privacy')}
                  className="hover:text-[#172B4D]"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalModal('terms')}
                  className="hover:text-[#172B4D]"
                >
                  Terms of Service
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-[#E6EAF0] pt-6 text-xs text-[#667085] sm:flex-row">
          <p>© {new Date().getFullYear()} InvoiceGuard AI. All rights reserved.</p>
          <p className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#12B76A]" />
            Human-in-the-loop accounts payable verification
          </p>
        </div>
      </div>

      {/* Simple Legal Info Modal */}
      {legalModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#172B4D]/40 p-4 backdrop-blur-xs"
          onClick={() => setLegalModal(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[#E6EAF0] bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E6EAF0] pb-3">
              <h3 className="text-base font-bold text-[#172B4D]">
                {legalModal === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="rounded-lg p-1 text-[#667085] hover:bg-[#F7F9FC] hover:text-[#172B4D]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-[#667085]">
              {legalModal === 'privacy'
                ? 'InvoiceGuard AI processes uploaded supplier invoices solely for structured extraction, validation, duplicate detection, and authorized accounts payable review. Private invoice files are accessible only to authenticated, authorized staff.'
                : 'InvoiceGuard AI is an invoice verification and review support tool. Final financial approval and disbursement decisions remain strictly under authorized human staff control.'}
            </p>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="rounded-xl bg-[#4169E1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3558C9]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
