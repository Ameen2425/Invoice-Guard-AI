"""Vendor directory, detail, and vendor invoice history endpoints."""
from decimal import Decimal
from django.db.models import Count, Max, Q, Sum
from django.db.models.functions import Coalesce
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from invoices.models import Invoice
from invoices.serializers import InvoiceListSerializer
from .models import Vendor
from .serializers import VendorSerializer


def annotated_vendors_queryset():
    return Vendor.objects.annotate(
        invoice_count=Count('invoices', distinct=True),
        total_invoice_value=Coalesce(Sum('invoices__grand_total'), Decimal('0.00')),
        open_exception_count=Count(
            'invoices__exceptions',
            filter=Q(invoices__exceptions__is_resolved=False),
            distinct=True,
        ),
        last_invoice_date=Max('invoices__invoice_date'),
    )


class VendorListCreateView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = VendorSerializer

    def get_queryset(self):
        qs = annotated_vendors_queryset()
        q = self.request.query_params.get('search', '').strip()
        if q:
            qs = qs.filter(
                Q(name__icontains=q)
                | Q(tax_id__icontains=q)
                | Q(email__icontains=q)
                | Q(vendor_code__icontains=q)
            )
        verified = self.request.query_params.get('verified', '').strip().lower()
        if verified in ('true', '1'):
            qs = qs.filter(is_verified=True)
        elif verified in ('false', '0'):
            qs = qs.filter(is_verified=False)

        sort = self.request.query_params.get('sort', 'name')
        allowed_sorts = {
            'name': 'name',
            '-name': '-name',
            'total_invoice_value': 'total_invoice_value',
            '-total_invoice_value': '-total_invoice_value',
            'invoice_count': 'invoice_count',
            '-invoice_count': '-invoice_count',
            'created_at': 'created_at',
            '-created_at': '-created_at',
        }
        return qs.order_by(allowed_sorts.get(sort, 'name'))


class VendorDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = VendorSerializer

    def get_queryset(self):
        return annotated_vendors_queryset()


class VendorInvoicesView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        vendor = Vendor.objects.filter(pk=pk).first()
        if not vendor:
            return Response({'detail': 'Vendor not found.'}, status=status.HTTP_404_NOT_FOUND)
        invoices = (
            Invoice.objects.filter(vendor=vendor)
            .select_related('vendor', 'uploaded_by', 'reviewed_by', 'extraction')
            .prefetch_related('exceptions')
            .order_by('-invoice_date', '-created_at')
        )
        serializer = InvoiceListSerializer(invoices, many=True)
        return Response({'results': serializer.data, 'count': invoices.count()})
