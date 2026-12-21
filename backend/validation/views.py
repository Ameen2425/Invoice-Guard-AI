"""API views for Exceptions & Duplicates queue, resolution, and validation rules config."""
from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from extraction.providers.factory import get_provider_status_summary
from invoices.models import Invoice, ReviewHistory
from .models import InvoiceException, ValidationConfig
from .serializers import InvoiceExceptionSerializer, ValidationConfigSerializer


class ExceptionListView(generics.ListAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = InvoiceExceptionSerializer

    def get_queryset(self):
        qs = (
            InvoiceException.objects.select_related(
                'invoice', 'invoice__vendor', 'related_invoice', 'related_invoice__vendor', 'resolved_by'
            )
            .all()
        )
        exc_type = self.request.query_params.get('exception_type', '').strip()
        if exc_type:
            qs = qs.filter(exception_type=exc_type)

        resolved = self.request.query_params.get('resolved', '').strip().lower()
        if resolved in ('true', '1'):
            qs = qs.filter(is_resolved=True)
        elif resolved in ('false', '0'):
            qs = qs.filter(is_resolved=False)

        severity = self.request.query_params.get('severity', '').strip()
        if severity:
            qs = qs.filter(severity=severity)

        q = self.request.query_params.get('search', '').strip()
        if q:
            qs = qs.filter(
                Q(reason__icontains=q)
                | Q(invoice__invoice_number__icontains=q)
                | Q(invoice__vendor__name__icontains=q)
                | Q(invoice__vendor_name_extracted__icontains=q)
            )
        return qs

    def list(self, request, *args, **kwargs):
        response = super().list(request, *args, **kwargs)
        counts = InvoiceException.objects.filter(is_resolved=False).aggregate(
            total_open=Count('id'),
            potential_duplicate=Count('id', filter=Q(exception_type=InvoiceException.TYPE_DUPLICATE)),
            missing_information=Count('id', filter=Q(exception_type=InvoiceException.TYPE_MISSING)),
            incorrect_total=Count('id', filter=Q(exception_type=InvoiceException.TYPE_INCORRECT_TOTAL)),
            low_confidence=Count('id', filter=Q(exception_type=InvoiceException.TYPE_LOW_CONFIDENCE)),
            invalid_dates=Count('id', filter=Q(exception_type=InvoiceException.TYPE_INVALID_DATES)),
        )
        response.data['summary_counts'] = counts
        return response


class ResolveExceptionView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        exc = InvoiceException.objects.select_related('invoice').filter(pk=pk).first()
        if not exc:
            return Response({'detail': 'Exception not found.'}, status=status.HTTP_404_NOT_FOUND)

        note = (request.data.get('resolution_note') or '').strip()
        exc.is_resolved = True
        exc.resolved_by = request.user
        exc.resolved_at = timezone.now()
        exc.resolution_note = note or 'Verified against original invoice document.'
        exc.save(update_fields=['is_resolved', 'resolved_by', 'resolved_at', 'resolution_note'])

        invoice = exc.invoice
        # Add field to manually_edited_fields if confidence/quality warning was verified by human
        if exc.exception_type == InvoiceException.TYPE_LOW_CONFIDENCE and exc.field_name:
            edited = list(invoice.manually_edited_fields or [])
            if exc.field_name not in edited:
                edited.append(exc.field_name)
                invoice.manually_edited_fields = edited

        remaining = invoice.exceptions.filter(is_resolved=False)
        if invoice.status not in (Invoice.STATUS_REVIEWED, Invoice.STATUS_REJECTED):
            if remaining.filter(exception_type=InvoiceException.TYPE_DUPLICATE).exists():
                invoice.status = Invoice.STATUS_POSSIBLE_DUPLICATE
            elif remaining.exists():
                invoice.status = Invoice.STATUS_NEEDS_REVIEW
            else:
                invoice.status = Invoice.STATUS_READY_FOR_REVIEW
            invoice.processing_stage = invoice.status

        invoice.save(update_fields=['manually_edited_fields', 'status', 'processing_stage', 'updated_at'])

        ReviewHistory.objects.create(
            invoice=invoice,
            actor=request.user,
            action=ReviewHistory.ACTION_EXCEPTION_RESOLVED,
            changes={'exception_id': exc.pk, 'exception_type': exc.exception_type, 'field_name': exc.field_name},
            note=exc.resolution_note,
        )

        return Response(InvoiceExceptionSerializer(exc).data, status=status.HTTP_200_OK)


class ValidationConfigView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        cfg = ValidationConfig.get_active()
        return Response({
            'config': ValidationConfigSerializer(cfg).data,
            'extraction_provider': get_provider_status_summary(),
        })

    def patch(self, request):
        cfg = ValidationConfig.get_active()
        serializer = ValidationConfigSerializer(cfg, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save(updated_by=request.user)
        return Response({
            'config': serializer.data,
            'extraction_provider': get_provider_status_summary(),
        })
