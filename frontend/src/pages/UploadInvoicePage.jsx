import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileText,
  Image as ImageIcon,
  Loader2,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { InvoiceStatusBadge } from '../components/common/StatusBadge';
import { useToast } from '../hooks/useToast';
import { invoicesApi } from '../services/api';
import { extractApiError, formatCurrency, formatFileSize } from '../utils/formatters';

const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];
const MAX_SIZE_BYTES = 15 * 1024 * 1024;

const PIPELINE_STEPS = [
  { key: 'uploading', label: 'Uploading' },
  { key: 'reading_document', label: 'Reading document' },
  { key: 'extracting_information', label: 'Extracting information' },
  { key: 'validating_information', label: 'Validating information' },
  { key: 'ready', label: 'Ready for review' },
];

function validateClientFile(file) {
  const lower = (file.name || '').toLowerCase();
  const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
  if (!hasValidExt) {
    return `Unsupported format "${file.name}". Only PDF, JPG, and PNG files are permitted.`;
  }
  if (file.size <= 0) {
    return `File "${file.name}" is empty.`;
  }
  if (file.size > MAX_SIZE_BYTES) {
    return `File "${file.name}" exceeds the 15 MB size limit.`;
  }
  return null;
}

export function UploadInvoicePage() {
  const toast = useToast();
  const inputRef = useRef(null);

  const [dragActive, setDragActive] = useState(false);
  const [queue, setQueue] = useState([]);
  const [processingAll, setProcessingAll] = useState(false);
  const [selectedPreviewId, setSelectedPreviewId] = useState(null);

  const addFiles = useCallback(
    (fileList) => {
      const incoming = Array.from(fileList || []);
      const added = [];
      incoming.forEach((file) => {
        const errMsg = validateClientFile(file);
        if (errMsg) {
          toast.error('File rejected', errMsg);
          return;
        }
        const isImage = file.type.startsWith('image/') || /\.(jpg|jpeg|png)$/i.test(file.name);
        const previewUrl = URL.createObjectURL(file);
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        added.push({
          id,
          file,
          name: file.name,
          size: file.size,
          isImage,
          previewUrl,
          stage: 'queued',
          uploadProgress: 0,
          error: '',
          invoice: null,
        });
      });

      if (added.length > 0) {
        setQueue((prev) => [...prev, ...added]);
        setSelectedPreviewId((cur) => cur || added[0].id);
      }
    },
    [toast]
  );

  const updateItem = (id, patch) => {
    setQueue((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeItem = (id) => {
    setQueue((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      const next = prev.filter((i) => i.id !== id);
      if (selectedPreviewId === id) {
        setSelectedPreviewId(next[0]?.id || null);
      }
      return next;
    });
  };

  const processSingleItem = async (item) => {
    try {
      // Stage 1: Real file upload with Axios progress
      updateItem(item.id, { stage: 'uploading', uploadProgress: 0, error: '' });
      const uploadRes = await invoicesApi.upload(item.file, {
        deferProcess: true,
        onUploadProgress: (evt) => {
          const pct = evt.total ? Math.round((evt.loaded / evt.total) * 100) : 50;
          updateItem(item.id, { uploadProgress: pct });
        },
      });
      const invoiceId = uploadRes.data.id;

      // Stage 2 & 3: Real backend document reading + OCR/AI extraction
      updateItem(item.id, {
        stage: 'extracting_information',
        uploadProgress: 100,
        invoice: uploadRes.data,
      });
      const extRes = await invoicesApi.extractStage(invoiceId);

      // Stage 4: Real business validation (duplicates, math, missing fields, dates, confidence)
      updateItem(item.id, { stage: 'validating_information', invoice: extRes.data });
      const valRes = await invoicesApi.validateStage(invoiceId);

      // Stage 5: Done -> Ready for review / Needs review / Possible duplicate
      updateItem(item.id, {
        stage: 'completed',
        invoice: valRes.data,
      });

      toast.success(
        'Invoice processed',
        `${item.name} is ${valRes.data.status_display.toLowerCase()}.`
      );
    } catch (err) {
      const msg = extractApiError(err, 'Processing failed during upload or extraction.');
      updateItem(item.id, { stage: 'error', error: msg });
      toast.error(`Failed: ${item.name}`, msg);
    }
  };

  const handleStartProcessing = async () => {
    const pending = queue.filter((q) => q.stage === 'queued' || q.stage === 'error');
    if (pending.length === 0) return;
    setProcessingAll(true);
    for (const item of pending) {
      await processSingleItem(item);
    }
    setProcessingAll(false);
  };

  const selectedItem = queue.find((q) => q.id === selectedPreviewId) || queue[0] || null;
  const pendingCount = queue.filter((q) => q.stage === 'queued' || q.stage === 'error').length;

  const getStepIndex = (stage) => {
    if (stage === 'queued') return -1;
    if (stage === 'uploading') return 0;
    if (stage === 'reading_document') return 1;
    if (stage === 'extracting_information') return 2;
    if (stage === 'validating_information') return 3;
    if (stage === 'completed') return 5;
    return -1;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-[#64748B]">
            Upload supplier invoices in PDF, JPG, or PNG format (up to 15 MB each). Documents pass
            through real OCR/AI extraction and business validation before human sign-off.
          </p>
        </div>
        {pendingCount > 0 && (
          <button
            type="button"
            onClick={handleStartProcessing}
            disabled={processingAll}
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-[#4338CA] disabled:opacity-60"
          >
            {processingAll ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Processing Queue...
              </>
            ) : (
              <>
                <UploadCloud className="h-4 w-4" />
                Process {pendingCount} Invoice{pendingCount > 1 ? 's' : ''}
              </>
            )}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Dropzone + File Queue */}
        <div className="space-y-5 lg:col-span-7">
          <div
            onDragEnter={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setDragActive(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              addFiles(e.dataTransfer.files);
            }}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed bg-white px-6 py-10 text-center transition ${
              dragActive
                ? 'border-[#4F46E5] bg-indigo-50/50'
                : 'border-[#E5E7EB] hover:border-[#4F46E5]/60 hover:bg-slate-50/50'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              multiple
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              className="hidden"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5]">
              <UploadCloud className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-[#111827]">
              Drag and drop invoice files here, or{' '}
              <span className="text-[#4F46E5] underline underline-offset-2">browse files</span>
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              Supports multi-file batch upload · PDF, JPG, PNG · Max 15 MB per file
            </p>
          </div>

          {/* Queue Items */}
          {queue.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-xs font-semibold tracking-wider text-[#64748B] uppercase">
                Upload &amp; Processing Queue ({queue.length})
              </h2>
              {queue.map((item) => {
                const activeIdx = getStepIndex(item.stage);
                const isSelected = selectedItem?.id === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedPreviewId(item.id)}
                    className={`cursor-pointer rounded-xl border bg-white p-4 transition ${
                      isSelected ? 'border-[#4F46E5] ring-2 ring-[#4F46E5]/10' : 'border-[#E5E7EB]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[#4F46E5]">
                          {item.isImage ? <ImageIcon className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#111827]">{item.name}</p>
                          <p className="text-xs text-[#64748B] tabular-nums">{formatFileSize(item.size)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {item.invoice && <InvoiceStatusBadge status={item.invoice.status} size="xs" />}
                        {item.stage === 'queued' && (
                          <button
                            type="button"
                            aria-label={`Remove ${item.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              removeItem(item.id);
                            }}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-[#DC2626]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Real Pipeline Stages */}
                    {item.stage !== 'queued' && (
                      <div className="mt-4">
                        {item.stage === 'uploading' && (
                          <div className="mb-3">
                            <div className="mb-1 flex justify-between text-[11px] text-[#64748B] tabular-nums">
                              <span>Uploading binary document...</span>
                              <span>{item.uploadProgress}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full bg-[#4F46E5] transition-all"
                                style={{ width: `${item.uploadProgress}%` }}
                              />
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                          {PIPELINE_STEPS.map((step, idx) => {
                            const done = item.stage === 'completed' || idx < activeIdx;
                            const current =
                              (item.stage !== 'completed' && idx === activeIdx) ||
                              (item.stage === 'extracting_information' && idx === 1 && activeIdx === 2);
                            return (
                              <div
                                key={step.key}
                                className={`flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-[11px] font-medium ${
                                  done
                                    ? 'border-emerald-200 bg-emerald-50 text-[#16A34A]'
                                    : current
                                    ? 'border-indigo-200 bg-indigo-50 text-[#4F46E5]'
                                    : 'border-[#E5E7EB] bg-[#F8FAFC] text-[#64748B]'
                                }`}
                              >
                                {done ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                ) : current ? (
                                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                                ) : (
                                  <span className="h-2 w-2 shrink-0 rounded-full bg-slate-300" />
                                )}
                                <span className="truncate">{step.label}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {item.error && (
                      <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#DC2626]">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{item.error}</span>
                      </div>
                    )}

                    {item.stage === 'completed' && item.invoice && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2.5 text-xs">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                          <span>
                            <span className="text-[#64748B]">Vendor:</span>{' '}
                            <strong className="text-[#111827]">
                              {item.invoice.vendor_name || 'Missing'}
                            </strong>
                          </span>
                          <span>
                            <span className="text-[#64748B]">Inv #:</span>{' '}
                            <strong className="text-[#111827] tabular-nums">
                              {item.invoice.invoice_number || 'Missing'}
                            </strong>
                          </span>
                          <span>
                            <span className="text-[#64748B]">Total:</span>{' '}
                            <strong className="text-[#111827] tabular-nums">
                              {formatCurrency(item.invoice.grand_total, item.invoice.currency)}
                            </strong>
                          </span>
                          {item.invoice.open_exceptions_count > 0 && (
                            <span className="font-medium text-[#D97706]">
                              {item.invoice.open_exceptions_count} warning(s)
                            </span>
                          )}
                        </div>
                        <Link
                          to={`/invoices/${item.invoice.id}/review`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 rounded-md bg-[#4F46E5] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#4338CA]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Open Review
                        </Link>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Document Preview Pane */}
        <div className="lg:col-span-5">
          <div className="sticky top-22 rounded-xl border border-[#E5E7EB] bg-white p-4">
            <div className="mb-3 flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h2 className="text-sm font-semibold text-[#111827]">Document Preview</h2>
              {selectedItem && (
                <span className="max-w-48 truncate text-xs text-[#64748B]">{selectedItem.name}</span>
              )}
            </div>

            {!selectedItem ? (
              <div className="flex h-80 flex-col items-center justify-center rounded-lg border border-dashed border-[#E5E7EB] bg-[#F8FAFC] p-6 text-center">
                <FileText className="mb-2 h-8 w-8 text-slate-300" />
                <p className="text-xs text-[#64748B]">
                  Select or drop an invoice file to inspect its preview before processing.
                </p>
              </div>
            ) : selectedItem.isImage ? (
              <div className="overflow-hidden rounded-lg border border-[#E5E7EB] bg-slate-100">
                <img
                  src={selectedItem.previewUrl}
                  alt={selectedItem.name}
                  className="max-h-[520px] w-full object-contain"
                />
              </div>
            ) : (
              <div className="overflow-hidden rounded-lg border border-[#E5E7EB] bg-slate-100">
                <iframe
                  title={selectedItem.name}
                  src={selectedItem.previewUrl}
                  className="h-[520px] w-full"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
