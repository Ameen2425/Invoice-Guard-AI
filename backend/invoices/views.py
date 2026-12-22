"""Invoice CRUD, Upload, Pipeline Trigger, Human Review, and Secure Document Serving Views."""
import os
from decimal import Decimal, InvalidOperation

from django.db.models import Count, Q
from django.http import FileResponse, HttpResponse
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from extraction.preprocessor import FileValidationError, render_page_png_bytes, validate_uploaded_file
from .fixtures_generator import generate_demo_sample_invoices
from .models import Invoice, ReviewHistory
from .pipeline import process_invoice_full_pipeline, run_extraction_stage, run_validation_stage
from .serializers import InvoiceDetailSerializer, InvoiceListSerializer, InvoiceUpdateSerializer


class InvoiceListView(generics.ListAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = InvoiceListSerializer

    def get_queryset(self):
        qs = (
            Invoice.objects.select_related('vendor', 'uploaded_by', 'reviewed_by', 'extraction')
            .annotate(open_exceptions_count_ann=Count('exceptions', filter=Q(exceptions__is_resolved=False)))
            .all()
        )
        params = self.request.query_params

        q = params.get('search', '').strip()
        if q:
            qs = qs.filter(
                Q(invoice_number__icontains=q)
                | Q(original_filename__icontains=q)
                | Q(po_number__icontains=q)
                | Q(vendor__name__icontains=q)
                | Q(vendor_name_extracted__icontains=q)
            )

        status_filter = params.get('status', '').strip()
        if status_filter:
            statuses = [s.strip() for s in status_filter.split(',') if s.strip()]
            qs = qs.filter(status__in=statuses)

        review_status = params.get('review_status', '').strip()
        if review_status:
            qs = qs.filter(review_status=review_status)

        if params.get('pending_only', '').lower() in ('true', '1'):
            qs = qs.filter(
                status__in=[
                    Invoice.STATUS_READY_FOR_REVIEW,
                    Invoice.STATUS_NEEDS_REVIEW,
                    Invoice.STATUS_POSSIBLE_DUPLICATE,
                ]
            )

        vendor_id = params.get('vendor', '').strip()
        if vendor_id.isdigit():
            qs = qs.filter(vendor_id=int(vendor_id))

        date_from = params.get('date_from', '').strip()
        if date_from:
            qs = qs.filter(invoice_date__gte=date_from)
        date_to = params.get('date_to', '').strip()
        if date_to:
            qs = qs.filter(invoice_date__lte=date_to)

        amount_min = params.get('amount_min', '').strip()
        if amount_min:
            try:
                qs = qs.filter(grand_total__gte=Decimal(amount_min))
            except InvalidOperation:
                pass
        amount_max = params.get('amount_max', '').strip()
        if amount_max:
            try:
                qs = qs.filter(grand_total__lte=Decimal(amount_max))
            except InvalidOperation:
                pass

        demo_filter = params.get('demo', '').strip().lower()
        if demo_filter in ('true', '1'):
            qs = qs.filter(is_demo_data=True)
        elif demo_filter in ('false', '0'):
            qs = qs.filter(is_demo_data=False)

        ordering = params.get('ordering', '-created_at').strip()
        allowed_ordering = {
            'created_at', '-created_at',
            'invoice_date', '-invoice_date',
            'due_date', '-due_date',
            'grand_total', '-grand_total',
            'invoice_number', '-invoice_number',
            'status', '-status',
        }
        if ordering in allowed_ordering:
            qs = qs.order_by(ordering, '-id')
        else:
            qs = qs.order_by('-created_at', '-id')
        return qs


class InvoiceUploadView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        uploaded = request.FILES.get('file')
        if not uploaded:
            return Response({'detail': 'No invoice file provided.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            mime_type, sha256, size = validate_uploaded_file(uploaded)
        except FileValidationError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        defer_process = str(request.data.get('defer_process', 'false')).lower() in ('1', 'true', 'yes')

        invoice = Invoice.objects.create(
            uploaded_by=request.user,
            original_filename=os.path.basename(uploaded.name)[:255],
            file=uploaded,
            file_mime_type=mime_type,
            file_size=size,
            file_sha256=sha256,
            status=Invoice.STATUS_READING if defer_process else Invoice.STATUS_UPLOADING,
            processing_stage=Invoice.STATUS_READING if defer_process else Invoice.STATUS_UPLOADING,
        )

        ReviewHistory.objects.create(
            invoice=invoice,
            actor=request.user,
            action=ReviewHistory.ACTION_UPLOADED,
            changes={'filename': invoice.original_filename, 'size_bytes': size, 'mime_type': mime_type},
            note='Document uploaded and validated.',
        )

        if not defer_process:
            try:
                process_invoice_full_pipeline(invoice, actor=request.user)
            except Exception as exc:
                invoice.refresh_from_db()
                return Response(
                    {
                        'detail': f'Document uploaded, but extraction encountered an error: {exc}',
                        'invoice': InvoiceDetailSerializer(invoice).data,
                    },
                    status=status.HTTP_201_CREATED,
                )

        invoice.refresh_from_db()
        return Response(InvoiceDetailSerializer(invoice).data, status=status.HTTP_201_CREATED)


class InvoiceExtractStageView(APIView):
    """Run extraction stage on an uploaded invoice (supports real multi-step upload progress)."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        invoice = Invoice.objects.filter(pk=pk).first()
        if not invoice:
            return Response({'detail': 'Invoice not found.'}, status=status.HTTP_404_NOT_FOUND)
        try:
            run_extraction_stage(invoice, actor=request.user)
        except Exception as exc:
            return Response({'detail': f'Extraction failed: {exc}'}, status=status.HTTP_422_UNPROCESSABLE_ENTITY)
        invoice.refresh_from_db()
        return Response(InvoiceDetailSerializer(invoice).data, status=status.HTTP_200_OK)


class InvoiceValidateStageView(APIView):
    """Run business validation stage on an invoice."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        invoice = Invoice.objects.filter(pk=pk).first()
        if not invoice:
            return Response({'detail': 'Invoice not found.'}, status=status.HTTP_404_NOT_FOUND)
        run_validation_stage(invoice, actor=request.user)
        invoice.refresh_from_db()
        return Response(InvoiceDetailSerializer(invoice).data, status=status.HTTP_200_OK)


class InvoiceReExtractView(APIView):
    """Re-run OCR/AI extraction and validation on an existing invoice document."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        invoice = Invoice.objects.filter(pk=pk).first()
        if not invoice:
            return Response({'detail': 'Invoice not found.'}, status=status.HTTP_404_NOT_FOUND)
        if not invoice.file or not invoice.file.storage.exists(invoice.file.name):
            return Response({'detail': 'Original invoice file is unavailable.'}, status=status.HTTP_404_NOT_FOUND)
        try:
            invoice.manually_edited_fields = []
            invoice.save(update_fields=['manually_edited_fields', 'updated_at'])
            process_invoice_full_pipeline(invoice, actor=request.user)
        except Exception as exc:
            return Response({'detail': f'Re-extraction failed: {exc}'}, status=status.HTTP_422_UNPROCESSABLE_ENTITY)
        invoice.refresh_from_db()
        return Response(InvoiceDetailSerializer(invoice).data, status=status.HTTP_200_OK)


class InvoiceDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [permissions.IsAuthenticated]
    queryset = Invoice.objects.select_related(
        'vendor', 'uploaded_by', 'reviewed_by', 'extraction'
    ).prefetch_related('line_items', 'exceptions', 'exceptions__related_invoice', 'review_history', 'review_history__actor')

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return InvoiceUpdateSerializer
        return InvoiceDetailSerializer

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        invoice = serializer.save()
        # Re-run validation engine automatically after human corrections
        run_validation_stage(invoice, actor=request.user)
        invoice.refresh_from_db()
        return Response(InvoiceDetailSerializer(invoice).data)

    def perform_destroy(self, instance):
        file_field = instance.file
        super().perform_destroy(instance)
        if file_field and file_field.storage.exists(file_field.name):
            file_field.storage.delete(file_field.name)


class InvoiceReviewActionView(APIView):
    """Human-in-the-loop approval (for AP entry) or rejection with mandatory reason."""
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [JSONParser]

    def post(self, request, pk):
        invoice = Invoice.objects.filter(pk=pk).first()
        if not invoice:
            return Response({'detail': 'Invoice not found.'}, status=status.HTTP_404_NOT_FOUND)

        action = (request.data.get('action') or '').strip().lower()
        note = (request.data.get('note') or '').strip()

        if action == 'approve':
            if not (invoice.vendor or (invoice.vendor_name_extracted or '').strip()):
                return Response(
                    {'detail': 'Cannot mark reviewed while Vendor Name is missing.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if invoice.grand_total is None:
                return Response(
                    {'detail': 'Cannot mark reviewed while Grand Total is missing.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            invoice.status = Invoice.STATUS_REVIEWED
            invoice.review_status = Invoice.REVIEW_APPROVED_FOR_ENTRY
            invoice.reviewed_by = request.user
            invoice.reviewed_at = timezone.now()
            invoice.rejection_reason = ''
            if note:
                invoice.reviewer_notes = note
            invoice.save(
                update_fields=[
                    'status', 'review_status', 'reviewed_by', 'reviewed_at',
                    'rejection_reason', 'reviewer_notes', 'updated_at',
                ]
            )

            # Resolve open exceptions only if caller confirms explicit review clearance
            if request.data.get('resolve_open_exceptions'):
                invoice.exceptions.filter(is_resolved=False).update(
                    is_resolved=True,
                    resolved_by=request.user,
                    resolved_at=timezone.now(),
                    resolution_note=note or 'Verified during human approval.',
                )

            ReviewHistory.objects.create(
                invoice=invoice,
                actor=request.user,
                action=ReviewHistory.ACTION_MARKED_REVIEWED,
                changes={'status': Invoice.STATUS_REVIEWED, 'review_status': Invoice.REVIEW_APPROVED_FOR_ENTRY},
                note=note or 'Approved by human reviewer for payment system entry.',
            )

        elif action == 'reject':
            reason = (request.data.get('reason') or note).strip()
            if not reason:
                return Response(
                    {'detail': 'A rejection reason is required when rejecting an invoice.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            invoice.status = Invoice.STATUS_REJECTED
            invoice.review_status = Invoice.REVIEW_REJECTED
            invoice.rejection_reason = reason
            invoice.reviewed_by = request.user
            invoice.reviewed_at = timezone.now()
            invoice.save(
                update_fields=[
                    'status', 'review_status', 'rejection_reason',
                    'reviewed_by', 'reviewed_at', 'updated_at',
                ]
            )
            ReviewHistory.objects.create(
                invoice=invoice,
                actor=request.user,
                action=ReviewHistory.ACTION_REJECTED,
                changes={'status': Invoice.STATUS_REJECTED, 'reason': reason},
                note=reason,
            )
        else:
            return Response(
                {'detail': 'Invalid review action. Use "approve" or "reject".'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        invoice.refresh_from_db()
        return Response(InvoiceDetailSerializer(invoice).data, status=status.HTTP_200_OK)


class InvoiceDownloadView(APIView):
    """Authenticated download of the original uploaded invoice document."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        invoice = Invoice.objects.filter(pk=pk).first()
        if not invoice or not invoice.file:
            return Response({'detail': 'Invoice document not found.'}, status=status.HTTP_404_NOT_FOUND)
        if not invoice.file.storage.exists(invoice.file.name):
            return Response({'detail': 'File missing on storage.'}, status=status.HTTP_404_NOT_FOUND)

        disposition = 'inline' if request.query_params.get('inline') == '1' else 'attachment'
        resp = FileResponse(invoice.file.open('rb'), content_type=invoice.file_mime_type or 'application/octet-stream')
        resp['Content-Disposition'] = f'{disposition}; filename="{invoice.original_filename}"'
        return resp


class InvoicePagePreviewView(APIView):
    """Authenticated page-by-page PNG renderer for PDF & Image split-screen viewer."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk, page_number):
        invoice = Invoice.objects.filter(pk=pk).first()
        if not invoice or not invoice.file:
            return Response({'detail': 'Invoice not found.'}, status=status.HTTP_404_NOT_FOUND)
        if not invoice.file.storage.exists(invoice.file.name):
            return Response({'detail': 'Stored file missing.'}, status=status.HTTP_404_NOT_FOUND)
        try:
            png_bytes = render_page_png_bytes(invoice.file.path, invoice.file_mime_type, page_number=page_number)
        except IndexError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_404_NOT_FOUND)
        return HttpResponse(png_bytes, content_type='image/png')


class DemoSampleInvoicesView(APIView):
    """Generate or clear clearly-labelled demo sample documents covering all 5 test cases."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        created = generate_demo_sample_invoices(request.user)
        return Response(
            {
                'detail': f'Generated {len(created)} demo sample invoice documents and ran real extraction & validation.',
                'count': len(created),
                'invoices': InvoiceListSerializer(created, many=True).data,
            },
            status=status.HTTP_201_CREATED,
        )

    def delete(self, request):
        demo_invoices = Invoice.objects.filter(is_demo_data=True)
        count = demo_invoices.count()
        for inv in demo_invoices:
            if inv.file and inv.file.storage.exists(inv.file.name):
                inv.file.storage.delete(inv.file.name)
        demo_invoices.delete()
        return Response({'detail': f'Deleted {count} demo sample invoice(s).', 'deleted': count})
