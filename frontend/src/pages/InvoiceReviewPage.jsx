import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileSearch,
  History,
  Info,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  Trash2,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ConfidenceBadge
} from '../components/common/ConfidenceBadge';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { EmptyState } from '../components/common/EmptyState';
import { CardSkeleton } from '../components/common/Skeleton';
import {
  DemoBadge,
  ExceptionTypeBadge,
  InvoiceStatusBadge,
  ReviewStatusBadge,
} from '../components/common/StatusBadge';
import { Tabs } from '../components/common/ui';
import { useToast } from '../hooks/useToast';
import { invoicesApi, validationApi } from '../services/api';
import { extractApiError, formatCurrency, formatDateTime } from '../utils/formatters';

function getFieldInputClasses({ isEdited, isMissing, isLowConf }) {
  if (isEdited) {
    return 'border-indigo-300 bg-[#EEF4FF]/25 focus:border-[#4169E1] focus:ring-[#4169E1]/15';
  }
  if (isMissing) {
    return 'border-red-300 bg-red-50/35 focus:border-[#F04438] focus:ring-[#F04438]/15';
  }
  if (isLowConf) {
    return 'border-amber-300 bg-amber-50/35 focus:border-[#F79009] focus:ring-[#F79009]/15';
  }
  return 'border-[#E6EAF0] bg-white focus:border-[#4169E1] focus:ring-[#4169E1]/15';
}

export function InvoiceReviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Left document viewer state
  const [pageNum, setPageNum] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [pageImageUrl, setPageImageUrl] = useState('');
  const [pageLoading, setPageLoading] = useState(false);

  // Editable form state
  const [form, setForm] = useState({
    vendor_name_extracted: '',
    vendor_tax_id_extracted: '',
    vendor_email_extracted: '',
    vendor_address_extracted: '',
    invoice_number: '',
    invoice_date: '',
    due_date: '',
    po_number: '',
    payment_terms: '',
    department: 'General Municipal',
    currency: 'USD',
    subtotal: '',
    tax_amount: '',
    shipping_charges: '',
    discount_amount: '',
    grand_total: '',
    reviewer_notes: '',
  });
  const [lineItems, setLineItems] = useState([]);
  const [showEvidence, setShowEvidence] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showRawText, setShowRawText] = useState(false);
  const [mobilePane, setMobilePane] = useState('data');

  // Action states
  const [saving, setSaving] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [approveWarnOpen, setApproveWarnOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [resolvingId, setResolvingId] = useState(null);

  const populateForm = useCallback((inv) => {
    setForm({
      vendor_name_extracted: inv.vendor_name_extracted || inv.vendor_name || '',
      vendor_tax_id_extracted: inv.vendor_tax_id_extracted || inv.vendor_detail?.tax_id || '',
      vendor_email_extracted: inv.vendor_email_extracted || inv.vendor_detail?.email || '',
      vendor_address_extracted: inv.vendor_address_extracted || inv.vendor_detail?.address || '',
      invoice_number: inv.invoice_number || '',
      invoice_date: inv.invoice_date || '',
      due_date: inv.due_date || '',
      po_number: inv.po_number || '',
      payment_terms: inv.payment_terms || '',
      department: inv.department || 'General Municipal',
      currency: inv.currency || 'USD',
      subtotal: inv.subtotal ?? '',
      tax_amount: inv.tax_amount ?? '',
      shipping_charges: inv.shipping_charges ?? '',
      discount_amount: inv.discount_amount ?? '',
      grand_total: inv.grand_total ?? '',
      reviewer_notes: inv.reviewer_notes || '',
    });
    setLineItems(
      (inv.line_items || []).map((li, idx) => ({
        line_number: li.line_number || idx + 1,
        description: li.description || '',
        quantity: li.quantity ?? '',
        unit_price: li.unit_price ?? '',
        tax_amount: li.tax_amount ?? '',
        line_total: li.line_total ?? '',
        confidence_score: li.confidence_score,
        source_evidence: li.source_evidence || '',
      }))
    );
  }, []);

  const fetchInvoice = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await invoicesApi.get(id);
      setInvoice(res.data);
      populateForm(res.data);
      setPageNum(1);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load invoice record.'));
    } finally {
      setLoading(false);
    }
  }, [id, populateForm]);

  useEffect(() => {
    fetchInvoice();
  }, [fetchInvoice]);

  // Authenticated page image loader
  useEffect(() => {
    if (!invoice?.id) return;
    let active = true;
    let objectUrl = '';
    setPageLoading(true);
    invoicesApi
      .fetchPagePreviewBlob(invoice.id, pageNum)
      .then((res) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(res.data);
        setPageImageUrl(objectUrl);
      })
      .catch(() => {
        if (active) setPageImageUrl('');
      })
      .finally(() => {
        if (active) setPageLoading(false);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [invoice?.id, pageNum]);

  const handleDownloadOriginal = async () => {
    try {
      const res = await invoicesApi.downloadBlob(invoice.id);
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = invoice.original_filename || `invoice-${invoice.id}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error('Download failed', extractApiError(err));
    }
  };

  const toNullableNum = (val) => {
    if (val === '' || val === null || val === undefined) return null;
    const n = Number(val);
    return Number.isNaN(n) ? null : n.toFixed(2);
  };

  const handleSaveChanges = async () => {
    setSaving(true);
    try {
      const payload = {
        vendor_name_extracted: form.vendor_name_extracted.trim(),
        vendor_tax_id_extracted: form.vendor_tax_id_extracted.trim(),
        vendor_email_extracted: form.vendor_email_extracted.trim(),
        vendor_address_extracted: form.vendor_address_extracted.trim(),
        invoice_number: form.invoice_number.trim(),
        invoice_date: form.invoice_date || null,
        due_date: form.due_date || null,
        po_number: form.po_number.trim(),
        payment_terms: form.payment_terms.trim(),
        department: form.department.trim() || 'General Municipal',
        currency: (form.currency || 'USD').trim().toUpperCase(),
        subtotal: toNullableNum(form.subtotal),
        tax_amount: toNullableNum(form.tax_amount),
        shipping_charges: toNullableNum(form.shipping_charges),
        discount_amount: toNullableNum(form.discount_amount),
        grand_total: toNullableNum(form.grand_total),
        reviewer_notes: form.reviewer_notes,
        line_items: lineItems
          .filter((li) => li.description.trim())
          .map((li, idx) => ({
            line_number: idx + 1,
            description: li.description.trim(),
            quantity: li.quantity === '' ? null : Number(li.quantity),
            unit_price: toNullableNum(li.unit_price),
            tax_amount: toNullableNum(li.tax_amount),
            line_total: toNullableNum(li.line_total),
            confidence_score: li.confidence_score ?? null,
            source_evidence: li.source_evidence || '',
          })),
      };
      const res = await invoicesApi.update(invoice.id, payload);
      setInvoice(res.data);
      populateForm(res.data);
      toast.success('Changes saved & re-validated', 'Invoice updated in database.');
    } catch (err) {
      toast.error('Save failed', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleResolveException = async (excId) => {
    setResolvingId(excId);
    try {
      await validationApi.resolveException(excId, 'Verified manually against original document.');
      await fetchInvoice();
      toast.success('Warning resolved', 'Validation status updated.');
    } catch (err) {
      toast.error('Could not resolve exception', extractApiError(err));
    } finally {
      setResolvingId(null);
    }
  };

  const executeApprove = async (resolveRemaining = false) => {
    setActionLoading(true);
    try {
      const res = await invoicesApi.reviewAction(invoice.id, {
        action: 'approve',
        note: form.reviewer_notes.trim() || 'Reviewed and verified for AP entry.',
        resolve_open_exceptions: resolveRemaining,
      });
      setInvoice(res.data);
      populateForm(res.data);
      setApproveWarnOpen(false);
      toast.success('Marked as Reviewed', 'Invoice approved by human reviewer for payment entry.');
    } catch (err) {
      toast.error('Approval failed', extractApiError(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleApproveClick = () => {
    const openExcs = (invoice?.exceptions || []).filter((e) => !e.is_resolved);
    if (openExcs.length > 0) {
      setApproveWarnOpen(true);
    } else {
      executeApprove(false);
    }
  };

  const handleRejectConfirm = async (reason) => {
    setActionLoading(true);
    try {
      const res = await invoicesApi.reviewAction(invoice.id, {
        action: 'reject',
        reason,
      });
      setInvoice(res.data);
      populateForm(res.data);
      setRejectOpen(false);
      toast.warning('Invoice Rejected', 'Rejection reason logged in audit history.');
    } catch (err) {
      toast.error('Rejection failed', extractApiError(err));
    } finally {
      setActionLoading(false);
    }
  };

  const expectedCalculatedTotal = useMemo(() => {
    if (form.subtotal === '' || form.subtotal === null) return null;
    const sub = Number(form.subtotal) || 0;
    const tax = Number(form.tax_amount) || 0;
    const ship = Number(form.shipping_charges) || 0;
    const disc = Number(form.discount_amount) || 0;
    return Number((sub + tax + ship - disc).toFixed(2));
  }, [form.subtotal, form.tax_amount, form.shipping_charges, form.discount_amount]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <CardSkeleton height="h-[640px]" />
        </div>
        <div className="lg:col-span-6">
          <CardSkeleton height="h-[640px]" />
        </div>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Invoice could not be loaded"
        description={error || 'Record was not found.'}
        action={
          <button
            type="button"
            onClick={() => navigate('/invoices')}
            className="rounded-lg bg-[#4169E1] px-4 py-2 text-sm font-medium text-white"
          >
            Back to All Invoices
          </button>
        }
      />
    );
  }

  const extraction = invoice.extraction;
  const confidences = extraction?.field_confidences || {};
  const evidence = extraction?.source_evidence || {};
  const editedSet = new Set(invoice.manually_edited_fields || []);
  const openExceptions = (invoice.exceptions || []).filter((e) => !e.is_resolved);
  const missingFieldsSet = new Set(
    openExceptions.filter((e) => e.exception_type === 'missing_information').map((e) => e.field_name)
  );

  const renderFieldHeader = (fieldKey, label, confKey = fieldKey, required = false) => {
    const val = form[fieldKey];
    const isMissing = missingFieldsSet.has(confKey) || (required && !String(val ?? '').trim());
    const isEdited = editedSet.has(confKey);
    const conf = confidences[confKey];
    const ev = evidence[confKey];
    return (
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
        <label className="text-xs font-medium text-[#172B4D]">
          {label} {required && <span className="text-[#F04438]">*</span>}
        </label>
        <div className="flex items-center gap-1.5">
          <ConfidenceBadge
            confidence={conf}
            isMissing={isMissing}
            isManuallyEdited={isEdited}
          />
          {showEvidence && ev?.text && (
            <span
              title={`Page ${ev.page || 1}: ${ev.text}`}
              className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-[#667085]"
            >
              <Info className="h-3 w-3" />
              p.{ev.page || 1}
            </span>
          )}
        </div>
      </div>
    );
  };

  const fieldStyle = (formKey, confKey = formKey, required = false) => {
    const val = form[formKey];
    const isEdited = editedSet.has(confKey);
    const isMissing = missingFieldsSet.has(confKey) || (required && !String(val ?? '').trim());
    const conf = confidences[confKey];
    const isLowConf = conf !== undefined && conf !== null && conf < 0.75;
    return getFieldInputClasses({ isEdited, isMissing, isLowConf });
  };

  return (
    <div className="space-y-4">
      {/* Top Action Header */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#E6EAF0] bg-white p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/invoices"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E6EAF0] bg-white px-3 text-xs font-medium text-[#172B4D] hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Invoices
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[#172B4D] tabular-nums">
                {invoice.invoice_number || invoice.original_filename}
              </h2>
              <InvoiceStatusBadge status={invoice.status} />
              <ReviewStatusBadge status={invoice.review_status} />
              {(invoice.is_demo_data || extraction?.extraction_mode === 'demo') && <DemoBadge />}
            </div>
            <p className="mt-0.5 text-xs text-[#667085]">
              {invoice.original_filename} · Uploaded {formatDateTime(invoice.created_at)} by{' '}
              {invoice.uploaded_by_username}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              setActionLoading(true);
              try {
                const res = await invoicesApi.reExtract(invoice.id);
                setInvoice(res.data);
                populateForm(res.data);
                toast.success('Re-extraction complete', 'OCR/AI fields refreshed from original document.');
              } catch (err) {
                toast.error('Re-extraction failed', extractApiError(err));
              } finally {
                setActionLoading(false);
              }
            }}
            disabled={saving || actionLoading}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E6EAF0] bg-white px-3 py-2 text-xs font-medium text-[#667085] hover:bg-slate-50 hover:text-[#172B4D] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${actionLoading ? 'animate-spin' : ''}`} />
            Re-Extract
          </button>
          <button
            type="button"
            onClick={handleSaveChanges}
            disabled={saving || actionLoading}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E6EAF0] bg-white px-3.5 py-2 text-xs font-semibold text-[#172B4D] hover:bg-slate-50 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save Changes
          </button>
          <button
            type="button"
            onClick={() => setRejectOpen(true)}
            disabled={saving || actionLoading}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-[#F04438] hover:bg-red-100 disabled:opacity-50"
          >
            <XCircle className="h-3.5 w-3.5" />
            Reject
          </button>
          <button
            type="button"
            onClick={handleApproveClick}
            disabled={saving || actionLoading}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#12B76A] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Mark as Reviewed
          </button>
        </div>
      </div>

      {/* Rejection Notice Banner if Rejected */}
      {invoice.status === 'rejected' && invoice.rejection_reason && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-[#F04438]">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Rejected by {invoice.reviewed_by_username || 'Reviewer'}</p>
            <p className="mt-0.5 text-[#172B4D]">Reason: {invoice.rejection_reason}</p>
          </div>
        </div>
      )}

      {/* Mobile / Tablet Pane Switcher (< 1024px) */}
      <div className="lg:hidden">
        <Tabs
          activeTab={mobilePane}
          onChange={setMobilePane}
          tabs={[
            { id: 'data', label: 'Extracted Data & Findings', badge: openExceptions.length || null },
            { id: 'document', label: `Document Preview (${invoice.page_count || 1}p)` },
          ]}
        />
      </div>

      {/* Split Screen Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 2xl:gap-8">
        {/* LEFT PANEL: Original Document Viewer */}
        <div className={`min-w-0 lg:col-span-6 ${mobilePane === 'document' ? 'block' : 'hidden lg:block'}`}>
          <div className="sticky top-20 flex flex-col overflow-hidden rounded-xl border border-[#E6EAF0] bg-white">
            {/* Viewer Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EAF0] bg-[#F7F9FC] px-4 py-2.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => setZoom((z) => Math.max(50, z - 20))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E6EAF0] bg-white text-[#172B4D] hover:bg-slate-50"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-12 text-center text-xs font-medium text-[#172B4D] tabular-nums">
                  {zoom}%
                </span>
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => setZoom((z) => Math.min(220, z + 20))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E6EAF0] bg-white text-[#172B4D] hover:bg-slate-50"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Reset zoom"
                  onClick={() => setZoom(100)}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E6EAF0] bg-white px-2 text-[11px] font-medium text-[#667085] hover:text-[#172B4D]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Fit
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Previous page"
                  disabled={pageNum <= 1}
                  onClick={() => setPageNum((p) => Math.max(1, p - 1))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E6EAF0] bg-white text-[#172B4D] hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-1.5 text-xs font-medium text-[#667085] tabular-nums">
                  Page {pageNum} / {invoice.page_count || 1}
                </span>
                <button
                  type="button"
                  aria-label="Next page"
                  disabled={pageNum >= (invoice.page_count || 1)}
                  onClick={() => setPageNum((p) => Math.min(invoice.page_count || 1, p + 1))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E6EAF0] bg-white text-[#172B4D] hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleDownloadOriginal}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#E6EAF0] bg-white px-2.5 text-xs font-medium text-[#172B4D] hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </button>
            </div>

            {/* Viewer Viewport */}
            <div className="relative h-[460px] overflow-auto bg-slate-100 p-4 sm:h-[620px] lg:h-[72vh]">
              {pageLoading ? (
                <div className="flex h-full items-center justify-center">
                  <Loader2 className="h-7 w-7 animate-spin text-[#4169E1]" />
                </div>
              ) : pageImageUrl ? (
                <div className="flex min-h-full items-start justify-center">
                  <img
                    src={pageImageUrl}
                    alt={`${invoice.original_filename} page ${pageNum}`}
                    style={{ width: `${zoom}%`, maxWidth: 'none' }}
                    className="rounded border border-[#E6EAF0] bg-white shadow-sm transition-[width] duration-150"
                  />
                </div>
              ) : (
                <div className="flex h-full flex-col items-center justify-center text-xs text-[#667085]">
                  <FileSearch className="mb-2 h-8 w-8 text-slate-300" />
                  Document preview could not be rendered. Use Download to inspect original file.
                </div>
              )}
            </div>

            {/* Extraction Provider & Scan Quality Footer */}
            {extraction && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6EAF0] bg-white px-4 py-2.5 text-[11px] text-[#667085]">
                <span>
                  Engine: <strong className="text-[#172B4D]">{extraction.provider_name}</strong> (
                  {extraction.processing_time_ms} ms)
                </span>
                <div className="flex items-center gap-3 tabular-nums">
                  <span>
                    Avg Conf:{' '}
                    <strong className="text-[#172B4D]">
                      {extraction.average_confidence != null
                        ? `${Math.round(extraction.average_confidence * 100)}%`
                        : '—'}
                    </strong>
                  </span>
                  <span>
                    Clarity:{' '}
                    <strong className={extraction.is_blurry ? 'text-[#F04438]' : 'text-[#12B76A]'}>
                      {extraction.image_quality_score != null
                        ? `${extraction.image_quality_score.toFixed(0)}/100`
                        : '—'}
                      {extraction.is_blurry ? ' (Blurry)' : ''}
                    </strong>
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT PANEL: Validation Warnings, Extracted Data Form & Line Items */}
        <div className={`min-w-0 space-y-5 lg:col-span-6 ${mobilePane === 'data' ? 'block' : 'hidden lg:block'}`}>
          {/* Validation Warnings & Duplicate Panel */}
          <div className="rounded-xl border border-[#E6EAF0] bg-white p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert
                  className={`h-4.5 w-4.5 ${
                    openExceptions.length > 0 ? 'text-[#F79009]' : 'text-[#12B76A]'
                  }`}
                />
                <h3 className="text-sm font-semibold text-[#172B4D]">
                  Validation Findings ({openExceptions.length} Open)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEvidence((v) => !v)}
                className="text-xs font-medium text-[#4169E1] hover:underline"
              >
                {showEvidence ? 'Hide Source Evidence' : 'Show Source Evidence'}
              </button>
            </div>

            {openExceptions.length === 0 ? (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-[#12B76A]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>All automated duplicate, math, date, and completeness checks passed.</span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {openExceptions.map((exc) => (
                  <div
                    key={exc.id}
                    className="rounded-lg border border-amber-200 bg-amber-50/40 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <ExceptionTypeBadge type={exc.exception_type} />
                      <button
                        type="button"
                        disabled={resolvingId === exc.id}
                        onClick={() => handleResolveException(exc.id)}
                        className="rounded-md border border-[#E6EAF0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#172B4D] hover:bg-slate-50 disabled:opacity-50"
                      >
                        {resolvingId === exc.id ? 'Resolving...' : 'Mark Verified / Resolve'}
                      </button>
                    </div>
                    <p className="mt-2 leading-relaxed text-[#172B4D]">{exc.reason}</p>
                    {exc.related_invoice_summary && (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-200 bg-white px-2.5 py-2">
                        <div className="text-[11px] text-[#667085]">
                          Matched Record:{' '}
                          <strong className="text-[#172B4D]">
                            {exc.related_invoice_summary.invoice_number ||
                              `#${exc.related_invoice_summary.id}`}
                          </strong>{' '}
                          · {exc.related_invoice_summary.vendor_name} ·{' '}
                          {formatCurrency(
                            exc.related_invoice_summary.grand_total,
                            exc.related_invoice_summary.currency
                          )}
                        </div>
                        <Link
                          to={`/invoices/${exc.related_invoice_summary.id}/review`}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4169E1] hover:underline"
                        >
                          Compare Invoice
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Field Legend */}
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#E6EAF0] pt-3 text-[11px] text-[#667085]">
              <span className="font-medium text-[#172B4D]">Indicators:</span>
              <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[#12B76A]">High Conf</span>
              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[#F79009]">Low Conf</span>
              <span className="rounded bg-red-50 px-1.5 py-0.5 text-[#F04438]">Missing</span>
              <span className="rounded bg-[#EEF4FF] px-1.5 py-0.5 text-[#4169E1]">Manually Edited</span>
            </div>
          </div>

          {/* Vendor Information Form */}
          <div className="rounded-xl border border-[#E6EAF0] bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#172B4D]">Vendor Information</h3>
              {invoice.vendor_detail && (
                <Link
                  to={`/vendors/${invoice.vendor_detail.id}`}
                  className="text-xs font-medium text-[#4169E1] hover:underline"
                >
                  {invoice.vendor_detail.vendor_code} Profile
                </Link>
              )}
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                {renderFieldHeader('vendor_name_extracted', 'Vendor Name', 'vendor_name', true)}
                <input
                  type="text"
                  value={form.vendor_name_extracted}
                  onChange={(e) => setForm({ ...form, vendor_name_extracted: e.target.value })}
                  className={`h-9.5 w-full rounded-lg border px-3 text-sm text-[#172B4D] focus:ring-2 focus:outline-none ${fieldStyle(
                    'vendor_name_extracted',
                    'vendor_name',
                    true
                  )}`}
                />
                {showEvidence && evidence.vendor_name?.text && (
                  <p className="mt-1 text-[11px] text-[#667085]">
                    Source: &ldquo;{evidence.vendor_name.text}&rdquo;
                  </p>
                )}
              </div>
              <div>
                {renderFieldHeader('vendor_tax_id_extracted', 'Vendor Tax ID', 'vendor_tax_id')}
                <input
                  type="text"
                  value={form.vendor_tax_id_extracted}
                  onChange={(e) => setForm({ ...form, vendor_tax_id_extracted: e.target.value })}
                  className={`h-9.5 w-full rounded-lg border px-3 text-sm text-[#172B4D] focus:ring-2 focus:outline-none ${fieldStyle(
                    'vendor_tax_id_extracted',
                    'vendor_tax_id'
                  )}`}
                />
              </div>
              <div>
                {renderFieldHeader('vendor_email_extracted', 'Vendor Email', 'vendor_email')}
                <input
                  type="email"
                  value={form.vendor_email_extracted}
                  onChange={(e) => setForm({ ...form, vendor_email_extracted: e.target.value })}
                  className={`h-9.5 w-full rounded-lg border px-3 text-sm text-[#172B4D] focus:ring-2 focus:outline-none ${fieldStyle(
                    'vendor_email_extracted',
                    'vendor_email'
                  )}`}
                />
              </div>
              <div className="sm:col-span-2">
                {renderFieldHeader('vendor_address_extracted', 'Vendor Address', 'vendor_address')}
                <input
                  type="text"
                  value={form.vendor_address_extracted}
                  onChange={(e) => setForm({ ...form, vendor_address_extracted: e.target.value })}
                  className={`h-9.5 w-full rounded-lg border px-3 text-sm text-[#172B4D] focus:ring-2 focus:outline-none ${fieldStyle(
                    'vendor_address_extracted',
                    'vendor_address'
                  )}`}
                />
              </div>
            </div>
          </div>

          {/* Invoice Header Details */}
          <div className="rounded-xl border border-[#E6EAF0] bg-white p-5">
            <h3 className="mb-4 text-sm font-semibold text-[#172B4D]">Invoice Details</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                {renderFieldHeader('invoice_number', 'Invoice Number', 'invoice_number', true)}
                <input
                  type="text"
                  value={form.invoice_number}
                  onChange={(e) => setForm({ ...form, invoice_number: e.target.value })}
                  className={`h-9.5 w-full rounded-lg border px-3 text-sm text-[#172B4D] tabular-nums focus:ring-2 focus:outline-none ${fieldStyle(
                    'invoice_number',
                    'invoice_number',
                    true
                  )}`}
                />
              </div>
              <div>
                {renderFieldHeader('po_number', 'Purchase Order #', 'po_number')}
                <input
                  type="text"
                  value={form.po_number}
                  onChange={(e) => setForm({ ...form, po_number: e.target.value })}
                  className={`h-9.5 w-full rounded-lg border px-3 text-sm text-[#172B4D] tabular-nums focus:ring-2 focus:outline-none ${fieldStyle(
                    'po_number',
                    'po_number'
                  )}`}
                />
              </div>
              <div>
                {renderFieldHeader('invoice_date', 'Invoice Date', 'invoice_date', true)}
                <input
                  type="date"
                  value={form.invoice_date || ''}
                  onChange={(e) => setForm({ ...form, invoice_date: e.target.value })}
                  className={`h-9.5 w-full rounded-lg border px-3 text-sm text-[#172B4D] tabular-nums focus:ring-2 focus:outline-none ${fieldStyle(
                    'invoice_date',
                    'invoice_date',
                    true
                  )}`}
                />
              </div>
              <div>
                {renderFieldHeader('due_date', 'Due Date', 'due_date')}
                <input
                  type="date"
                  value={form.due_date || ''}
                  onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                  className={`h-9.5 w-full rounded-lg border px-3 text-sm text-[#172B4D] tabular-nums focus:ring-2 focus:outline-none ${fieldStyle(
                    'due_date',
                    'due_date'
                  )}`}
                />
              </div>
              <div>
                {renderFieldHeader('payment_terms', 'Payment Terms', 'payment_terms')}
                <input
                  type="text"
                  value={form.payment_terms}
                  onChange={(e) => setForm({ ...form, payment_terms: e.target.value })}
                  placeholder="e.g., Net 30"
                  className={`h-9.5 w-full rounded-lg border px-3 text-sm text-[#172B4D] focus:ring-2 focus:outline-none ${fieldStyle(
                    'payment_terms',
                    'payment_terms'
                  )}`}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#172B4D]">Department</label>
                <input
                  type="text"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="h-9.5 w-full rounded-lg border border-[#E6EAF0] bg-white px-3 text-sm text-[#172B4D] focus:border-[#4169E1] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Line Items */}
          <div className="rounded-xl border border-[#E6EAF0] bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#172B4D]">
                Line Items ({lineItems.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  setLineItems((prev) => [
                    ...prev,
                    {
                      line_number: prev.length + 1,
                      description: '',
                      quantity: '1',
                      unit_price: '0.00',
                      tax_amount: '',
                      line_total: '0.00',
                    },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#E6EAF0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#4169E1] hover:bg-[#EEF4FF]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Line
              </button>
            </div>

            {lineItems.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#E6EAF0] py-6 text-center text-xs text-[#667085]">
                No structured line items extracted. Click &ldquo;Add Line&rdquo; to enter line items manually.
              </p>
            ) : (
              <div className="space-y-3">
                {lineItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-[#E6EAF0] bg-[#F7F9FC]/60 p-3"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#667085]">Item #{idx + 1}</span>
                      <button
                        type="button"
                        aria-label={`Remove line item ${idx + 1}`}
                        onClick={() =>
                          setLineItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-[#F04438]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                      <div className="sm:col-span-6">
                        <label className="mb-1 block text-[11px] text-[#667085]">Description</label>
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) => {
                            const val = e.target.value;
                            setLineItems((prev) =>
                              prev.map((li, i) => (i === idx ? { ...li, description: val } : li))
                            );
                          }}
                          className="h-8.5 w-full rounded-md border border-[#E6EAF0] bg-white px-2.5 text-xs focus:border-[#4169E1] focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[11px] text-[#667085]">Qty</label>
                        <input
                          type="number"
                          step="any"
                          value={item.quantity}
                          onChange={(e) => {
                            const val = e.target.value;
                            setLineItems((prev) =>
                              prev.map((li, i) => (i === idx ? { ...li, quantity: val } : li))
                            );
                          }}
                          className="h-8.5 w-full rounded-md border border-[#E6EAF0] bg-white px-2 text-xs tabular-nums focus:border-[#4169E1] focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[11px] text-[#667085]">Unit Price</label>
                        <input
                          type="number"
                          step="0.01"
                          value={item.unit_price}
                          onChange={(e) => {
                            const val = e.target.value;
                            setLineItems((prev) =>
                              prev.map((li, i) => (i === idx ? { ...li, unit_price: val } : li))
                            );
                          }}
                          className="h-8.5 w-full rounded-md border border-[#E6EAF0] bg-white px-2 text-xs tabular-nums focus:border-[#4169E1] focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[11px] text-[#667085]">Line Total</label>
                        <input
                          type="number"
                          step="0.01"
                          value={item.line_total}
                          onChange={(e) => {
                            const val = e.target.value;
                            setLineItems((prev) =>
                              prev.map((li, i) => (i === idx ? { ...li, line_total: val } : li))
                            );
                          }}
                          className="h-8.5 w-full rounded-md border border-[#E6EAF0] bg-white px-2 text-xs font-medium tabular-nums focus:border-[#4169E1] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Financial Summary */}
          <div className="rounded-xl border border-[#E6EAF0] bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#172B4D]">Financial Summary</h3>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Currency"
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value })}
                  className="h-8 rounded-md border border-[#E6EAF0] bg-white px-2 text-xs font-medium text-[#172B4D]"
                >
                  {['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'INR'].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                {expectedCalculatedTotal !== null && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, grand_total: expectedCalculatedTotal.toFixed(2) }))
                    }
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E6EAF0] bg-[#F7F9FC] px-2.5 text-[11px] font-medium text-[#4169E1] hover:bg-[#EEF4FF]"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Match Calc ({formatCurrency(expectedCalculatedTotal, form.currency)})
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                {renderFieldHeader('subtotal', 'Subtotal', 'subtotal')}
                <input
                  type="number"
                  step="0.01"
                  value={form.subtotal}
                  onChange={(e) => setForm({ ...form, subtotal: e.target.value })}
                  className={`h-9.5 w-full rounded-lg border px-3 text-sm tabular-nums focus:ring-2 focus:outline-none ${fieldStyle(
                    'subtotal'
                  )}`}
                />
              </div>
              <div>
                {renderFieldHeader('tax_amount', 'Tax Amount', 'tax_amount')}
                <input
                  type="number"
                  step="0.01"
                  value={form.tax_amount}
                  onChange={(e) => setForm({ ...form, tax_amount: e.target.value })}
                  className={`h-9.5 w-full rounded-lg border px-3 text-sm tabular-nums focus:ring-2 focus:outline-none ${fieldStyle(
                    'tax_amount'
                  )}`}
                />
              </div>
              <div>
                {renderFieldHeader('shipping_charges', 'Shipping Charges', 'shipping_charges')}
                <input
                  type="number"
                  step="0.01"
                  value={form.shipping_charges}
                  onChange={(e) => setForm({ ...form, shipping_charges: e.target.value })}
                  className={`h-9.5 w-full rounded-lg border px-3 text-sm tabular-nums focus:ring-2 focus:outline-none ${fieldStyle(
                    'shipping_charges'
                  )}`}
                />
              </div>
              <div>
                {renderFieldHeader('discount_amount', 'Discount', 'discount_amount')}
                <input
                  type="number"
                  step="0.01"
                  value={form.discount_amount}
                  onChange={(e) => setForm({ ...form, discount_amount: e.target.value })}
                  className={`h-9.5 w-full rounded-lg border px-3 text-sm tabular-nums focus:ring-2 focus:outline-none ${fieldStyle(
                    'discount_amount'
                  )}`}
                />
              </div>
              <div className="sm:col-span-2">
                {renderFieldHeader('grand_total', 'Grand Total', 'grand_total', true)}
                <input
                  type="number"
                  step="0.01"
                  value={form.grand_total}
                  onChange={(e) => setForm({ ...form, grand_total: e.target.value })}
                  className={`h-11 w-full rounded-lg border px-3 text-base font-bold tabular-nums focus:ring-2 focus:outline-none ${fieldStyle(
                    'grand_total',
                    'grand_total',
                    true
                  )}`}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-[#172B4D]">
                  Reviewer Notes
                </label>
                <textarea
                  rows={2}
                  value={form.reviewer_notes}
                  onChange={(e) => setForm({ ...form, reviewer_notes: e.target.value })}
                  placeholder="Optional AP audit notes or verification commentary..."
                  className="w-full rounded-lg border border-[#E6EAF0] px-3 py-2 text-sm text-[#172B4D] placeholder:text-slate-400 focus:border-[#4169E1] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Audit Trail & Raw OCR Text Collapsibles */}
          <div className="space-y-3">
            <div className="rounded-xl border border-[#E6EAF0] bg-white">
              <button
                type="button"
                onClick={() => setShowHistory((s) => !s)}
                className="flex w-full items-center justify-between px-5 py-3.5 text-left text-xs font-semibold text-[#172B4D]"
              >
                <span className="inline-flex items-center gap-2">
                  <History className="h-4 w-4 text-[#667085]" />
                  Audit &amp; Review History ({invoice.review_history?.length || 0})
                </span>
                <span className="text-[#4169E1]">{showHistory ? 'Hide' : 'Show'}</span>
              </button>
              {showHistory && (
                <div className="border-t border-[#E6EAF0] px-5 py-4">
                  <div className="space-y-3">
                    {(invoice.review_history || []).map((item) => (
                      <div key={item.id} className="text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#172B4D]">{item.action_display}</span>
                          <span className="text-[11px] text-[#667085]">{formatDateTime(item.created_at)}</span>
                        </div>
                        <p className="mt-0.5 text-[#667085]">
                          {item.note} — <span className="text-[#172B4D]">{item.actor_name}</span>
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {extraction?.raw_text && (
              <div className="rounded-xl border border-[#E6EAF0] bg-white">
                <button
                  type="button"
                  onClick={() => setShowRawText((s) => !s)}
                  className="flex w-full items-center justify-between px-5 py-3.5 text-left text-xs font-semibold text-[#172B4D]"
                >
                  <span>Extracted Raw OCR / PDF Text</span>
                  <span className="text-[#4169E1]">{showRawText ? 'Hide' : 'Inspect'}</span>
                </button>
                {showRawText && (
                  <pre className="max-h-60 overflow-auto border-t border-[#E6EAF0] bg-[#F7F9FC] p-4 text-[11px] leading-relaxed text-[#172B4D]">
                    {extraction.raw_text}
                  </pre>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reject Modal (requires reason) */}
      <ConfirmModal
        open={rejectOpen}
        title="Reject Invoice"
        description="Rejected invoices are prevented from payment entry and logged with your justification."
        confirmLabel="Reject Invoice"
        variant="danger"
        requireTextInput
        inputLabel="Rejection Reason"
        inputPlaceholder="e.g., Duplicate submission of INV-2026-1042 or unauthorized supplier charge..."
        loading={actionLoading}
        onConfirm={handleRejectConfirm}
        onClose={() => setRejectOpen(false)}
      />

      {/* Approve with remaining warnings modal */}
      <ConfirmModal
        open={approveWarnOpen}
        title="Confirm Review with Open Warnings"
        description={`This invoice still has ${openExceptions.length} unresolved exception(s). Confirming marks all open warnings as verified and approves the invoice for AP payment entry.`}
        confirmLabel="Confirm & Mark Reviewed"
        variant="primary"
        loading={actionLoading}
        onConfirm={() => executeApprove(true)}
        onClose={() => setApproveWarnOpen(false)}
      />
    </div>
  );
}
