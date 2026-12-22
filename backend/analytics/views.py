"""Live database-backed Dashboard, Analytics, and CSV/PDF Report Export endpoints."""
import csv
import io
from decimal import Decimal

from django.db.models import Avg, Count, Q, Sum
from django.db.models.functions import Coalesce, TruncMonth
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import permissions
from rest_framework.response import Response
from rest_framework.views import APIView

from extraction.models import InvoiceExtraction
from invoices.models import Invoice, ReviewHistory
from invoices.serializers import InvoiceListSerializer, ReviewHistorySerializer
from validation.models import InvoiceException
from validation.serializers import InvoiceExceptionSerializer
from vendors.models import Vendor


class DashboardView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        invoices_qs = Invoice.objects.select_related('vendor', 'uploaded_by', 'extraction').all()

        total_invoices = invoices_qs.count()
        successfully_processed = invoices_qs.filter(status=Invoice.STATUS_REVIEWED).count()
        pending_statuses = [
            Invoice.STATUS_READY_FOR_REVIEW,
            Invoice.STATUS_NEEDS_REVIEW,
            Invoice.STATUS_POSSIBLE_DUPLICATE,
        ]
        pending_review = invoices_qs.filter(status__in=pending_statuses).count()
        potential_duplicates = (
            invoices_qs.filter(
                Q(status=Invoice.STATUS_POSSIBLE_DUPLICATE)
                | Q(exceptions__exception_type=InvoiceException.TYPE_DUPLICATE, exceptions__is_resolved=False)
            )
            .distinct()
            .count()
        )
        total_value = invoices_qs.aggregate(total=Coalesce(Sum('grand_total'), Decimal('0.00')))['total']
        demo_count = invoices_qs.filter(is_demo_data=True).count()
        today = timezone.localdate()
        overdue_invoices = invoices_qs.filter(
            due_date__lt=today
        ).exclude(status__in=[Invoice.STATUS_REVIEWED, Invoice.STATUS_REJECTED]).count()
        high_risk_invoices = invoices_qs.filter(risk_level__in=['high', 'critical']).count()

        # Monthly processing overview based on real DB rows
        monthly_rows = (
            invoices_qs.annotate(month=TruncMonth('created_at'))
            .values('month')
            .annotate(
                volume=Count('id'),
                processed=Count('id', filter=Q(status=Invoice.STATUS_REVIEWED)),
                pending=Count('id', filter=Q(status__in=pending_statuses)),
                exceptions=Count('id', filter=Q(exceptions__is_resolved=False), distinct=True),
                total_amount=Coalesce(Sum('grand_total'), Decimal('0.00')),
            )
            .order_by('month')
        )
        monthly_overview = [
            {
                'month': row['month'].strftime('%Y-%m') if row['month'] else 'Unknown',
                'label': row['month'].strftime('%b %Y') if row['month'] else 'Unknown',
                'volume': row['volume'],
                'processed': row['processed'],
                'pending': row['pending'],
                'exceptions': row['exceptions'],
                'total_amount': float(row['total_amount']),
            }
            for row in monthly_rows
        ]

        # Status distribution (all 5 core review lifecycle buckets)
        status_keys = [
            (Invoice.STATUS_READY_FOR_REVIEW, 'Ready for Review'),
            (Invoice.STATUS_NEEDS_REVIEW, 'Needs Review'),
            (Invoice.STATUS_POSSIBLE_DUPLICATE, 'Possible Duplicate'),
            (Invoice.STATUS_REVIEWED, 'Reviewed'),
            (Invoice.STATUS_REJECTED, 'Rejected'),
        ]
        counts_by_status = dict(
            invoices_qs.values_list('status').annotate(c=Count('id'))
        )
        status_distribution = [
            {'status': key, 'label': label, 'count': counts_by_status.get(key, 0)}
            for key, label in status_keys
        ]

        recent_invoices = (
            invoices_qs.annotate(open_exceptions_count_ann=Count('exceptions', filter=Q(exceptions__is_resolved=False)))
            .order_by('-created_at', '-id')[:6]
        )

        attention_exceptions = (
            InvoiceException.objects.filter(is_resolved=False)
            .select_related('invoice', 'invoice__vendor', 'related_invoice', 'related_invoice__vendor', 'resolved_by')
            .order_by('-detected_at', '-id')[:6]
        )

        recent_activity = ReviewHistory.objects.select_related('actor', 'invoice').order_by('-created_at', '-id')[:10]

        return Response({
            'kpis': {
                'total_invoices': total_invoices,
                'successfully_processed': successfully_processed,
                'pending_review': pending_review,
                'potential_duplicates': potential_duplicates,
                'overdue_invoices': overdue_invoices,
                'high_risk_invoices': high_risk_invoices,
                'total_value': str(total_value),
                'demo_count': demo_count,
            },
            'monthly_overview': monthly_overview,
            'status_distribution': status_distribution,
            'recent_invoices': InvoiceListSerializer(recent_invoices, many=True).data,
            'attention_exceptions': InvoiceExceptionSerializer(attention_exceptions, many=True).data,
            'recent_activity': [
                {
                    **ReviewHistorySerializer(item).data,
                    'invoice_id': item.invoice_id,
                    'invoice_number': item.invoice.invoice_number or f'#{item.invoice_id}',
                }
                for item in recent_activity
            ],
        })


class AnalyticsOverviewView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        invoices_qs = Invoice.objects.all()
        exceptions_qs = InvoiceException.objects.all()
        extractions_qs = InvoiceExtraction.objects.all()

        total_invoices = invoices_qs.count()
        total_value = invoices_qs.aggregate(v=Coalesce(Sum('grand_total'), Decimal('0.00')))['v']
        reviewed_value = invoices_qs.filter(status=Invoice.STATUS_REVIEWED).aggregate(
            v=Coalesce(Sum('grand_total'), Decimal('0.00'))
        )['v']
        demo_count = invoices_qs.filter(is_demo_data=True).count()

        open_exc = exceptions_qs.filter(is_resolved=False).count()
        resolved_exc = exceptions_qs.filter(is_resolved=True).count()
        total_exc = open_exc + resolved_exc
        resolution_rate = round((resolved_exc / total_exc) * 100.0, 1) if total_exc > 0 else 0.0

        monthly_rows = (
            invoices_qs.annotate(month=TruncMonth('created_at'))
            .values('month')
            .annotate(
                total_count=Count('id'),
                reviewed_count=Count('id', filter=Q(status=Invoice.STATUS_REVIEWED)),
                rejected_count=Count('id', filter=Q(status=Invoice.STATUS_REJECTED)),
                exception_count=Count('id', filter=Q(exceptions__isnull=False), distinct=True),
                total_value=Coalesce(Sum('grand_total'), Decimal('0.00')),
            )
            .order_by('month')
        )
        monthly_processing = [
            {
                'month': r['month'].strftime('%Y-%m') if r['month'] else 'Unknown',
                'label': r['month'].strftime('%b %Y') if r['month'] else 'Unknown',
                'total_count': r['total_count'],
                'reviewed_count': r['reviewed_count'],
                'rejected_count': r['rejected_count'],
                'exception_count': r['exception_count'],
                'total_value': float(r['total_value']),
            }
            for r in monthly_rows
        ]

        status_keys = [
            (Invoice.STATUS_READY_FOR_REVIEW, 'Ready for Review'),
            (Invoice.STATUS_NEEDS_REVIEW, 'Needs Review'),
            (Invoice.STATUS_POSSIBLE_DUPLICATE, 'Possible Duplicate'),
            (Invoice.STATUS_REVIEWED, 'Reviewed'),
            (Invoice.STATUS_REJECTED, 'Rejected'),
        ]
        status_map = {
            row['status']: row
            for row in invoices_qs.values('status').annotate(
                count=Count('id'),
                value=Coalesce(Sum('grand_total'), Decimal('0.00')),
            )
        }
        status_distribution = [
            {
                'status': key,
                'label': label,
                'count': status_map.get(key, {}).get('count', 0),
                'value': float(status_map.get(key, {}).get('value', Decimal('0.00'))),
            }
            for key, label in status_keys
        ]

        exc_map = {
            row['exception_type']: row
            for row in exceptions_qs.values('exception_type').annotate(
                open_count=Count('id', filter=Q(is_resolved=False)),
                resolved_count=Count('id', filter=Q(is_resolved=True)),
                total_count=Count('id'),
            )
        }
        exception_statistics = [
            {
                'exception_type': key,
                'label': label,
                'open_count': exc_map.get(key, {}).get('open_count', 0),
                'resolved_count': exc_map.get(key, {}).get('resolved_count', 0),
                'total_count': exc_map.get(key, {}).get('total_count', 0),
            }
            for key, label in InvoiceException.TYPE_CHOICES
        ]

        vendor_rows = (
            Vendor.objects.annotate(
                invoice_count=Count('invoices', distinct=True),
                total_value=Coalesce(Sum('invoices__grand_total'), Decimal('0.00')),
                open_exceptions=Count(
                    'invoices__exceptions',
                    filter=Q(invoices__exceptions__is_resolved=False),
                    distinct=True,
                ),
            )
            .filter(invoice_count__gt=0)
            .order_by('-total_value', '-invoice_count')[:10]
        )
        vendor_volume = [
            {
                'id': v.id,
                'name': v.name,
                'vendor_code': v.vendor_code,
                'invoice_count': v.invoice_count,
                'total_value': float(v.total_value),
                'open_exceptions': v.open_exceptions,
            }
            for v in vendor_rows
        ]

        perf_agg = extractions_qs.aggregate(
            avg_time_ms=Avg('processing_time_ms'),
            avg_confidence=Avg('average_confidence'),
            avg_quality=Avg('image_quality_score'),
            blurry_count=Count('id', filter=Q(is_blurry=True)),
            total_extractions=Count('id'),
        )
        edited_count = sum(
            1 for inv in invoices_qs.only('manually_edited_fields') if inv.manually_edited_fields
        )
        mode_breakdown = list(
            extractions_qs.values('extraction_mode').annotate(count=Count('id')).order_by('-count')
        )

        return Response({
            'summary': {
                'total_invoices': total_invoices,
                'total_invoice_value': str(total_value),
                'reviewed_value': str(reviewed_value),
                'open_exceptions': open_exc,
                'resolved_exceptions': resolved_exc,
                'resolution_rate': resolution_rate,
                'demo_count': demo_count,
            },
            'monthly_processing': monthly_processing,
            'status_distribution': status_distribution,
            'exception_statistics': exception_statistics,
            'vendor_volume': vendor_volume,
            'processing_performance': {
                'total_extractions': perf_agg['total_extractions'] or 0,
                'avg_processing_time_ms': round(perf_agg['avg_time_ms'] or 0.0, 1),
                'avg_confidence': round((perf_agg['avg_confidence'] or 0.0) * 100.0, 1),
                'avg_image_quality': round(perf_agg['avg_quality'] or 0.0, 1),
                'blurry_scan_count': perf_agg['blurry_count'] or 0,
                'manually_edited_invoices': edited_count,
                'extraction_by_mode': mode_breakdown,
            },
        })


class ReportExportView(APIView):
    """Export filtered invoice & financial summary reports as CSV or PDF."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        fmt = (request.query_params.get('export_format') or request.query_params.get('type') or 'csv').strip().lower()
        qs = Invoice.objects.select_related('vendor').order_by('-created_at')

        status_f = request.query_params.get('status', '').strip()
        if status_f:
            qs = qs.filter(status=status_f)
        dept = request.query_params.get('department', '').strip()
        if dept:
            qs = qs.filter(department__icontains=dept)

        rows = list(qs[:500])

        if fmt == 'pdf':
            from reportlab.lib.pagesizes import letter
            from reportlab.pdfgen import canvas

            buf = io.BytesIO()
            c = canvas.Canvas(buf, pagesize=letter)
            w, h = letter
            c.setFont('Helvetica-Bold', 14)
            c.drawString(40, h - 45, 'InvoiceGuard AI — Accounts Payable Report')
            c.setFont('Helvetica', 9)
            c.drawString(40, h - 62, f'Generated: {timezone.now().strftime("%Y-%m-%d %H:%M UTC")} | Records: {len(rows)}')
            y = h - 90
            c.setFont('Helvetica-Bold', 8.5)
            c.drawString(40, y, 'Invoice #')
            c.drawString(135, y, 'Vendor')
            c.drawString(305, y, 'Status')
            c.drawString(405, y, 'Risk')
            c.drawRightString(w - 40, y, 'Grand Total')
            y -= 14
            c.setFont('Helvetica', 8.5)
            for inv in rows:
                if y < 50:
                    c.showPage()
                    y = h - 50
                vendor = (inv.vendor.name if inv.vendor else inv.vendor_name_extracted) or 'Unknown'
                c.drawString(40, y, (inv.invoice_number or f'#{inv.id}')[:18])
                c.drawString(135, y, vendor[:30])
                c.drawString(305, y, inv.status[:18])
                c.drawString(405, y, f'{inv.risk_score}/100 ({inv.risk_level})')
                c.drawRightString(w - 40, y, f'{inv.currency} {inv.grand_total or "0.00"}')
                y -= 13
            c.save()
            resp = HttpResponse(buf.getvalue(), content_type='application/pdf')
            resp['Content-Disposition'] = 'attachment; filename="invoiceguard_report.pdf"'
            return resp

        # Default CSV export
        out = io.StringIO()
        writer = csv.writer(out)
        writer.writerow([
            'ID', 'Invoice Number', 'Vendor', 'Department', 'Invoice Date', 'Due Date',
            'Currency', 'Subtotal', 'Tax', 'Grand Total', 'Status', 'Review Status',
            'Risk Score', 'Risk Level', 'Matching Status', 'Approval Status',
        ])
        for inv in rows:
            vendor = (inv.vendor.name if inv.vendor else inv.vendor_name_extracted) or ''
            writer.writerow([
                inv.id, inv.invoice_number, vendor, inv.department,
                inv.invoice_date or '', inv.due_date or '', inv.currency,
                inv.subtotal or '', inv.tax_amount or '', inv.grand_total or '',
                inv.status, inv.review_status, inv.risk_score, inv.risk_level,
                inv.matching_status, inv.approval_status,
            ])
        resp = HttpResponse(out.getvalue(), content_type='text/csv; charset=utf-8')
        resp['Content-Disposition'] = 'attachment; filename="invoiceguard_report.csv"'
        return resp
