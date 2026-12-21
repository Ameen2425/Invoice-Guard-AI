"""Serializers for validation exceptions and configurable validation rules."""
from rest_framework import serializers
from .models import InvoiceException, ValidationConfig


class RelatedInvoiceSummarySerializer(serializers.Serializer):
    id = serializers.IntegerField()
    invoice_number = serializers.CharField()
    vendor_name = serializers.SerializerMethodField()
    invoice_date = serializers.DateField()
    grand_total = serializers.DecimalField(max_digits=14, decimal_places=2)
    currency = serializers.CharField()
    status = serializers.CharField()

    def get_vendor_name(self, obj):
        return obj.vendor.name if obj.vendor else obj.vendor_name_extracted


class InvoiceExceptionSerializer(serializers.ModelSerializer):
    exception_type_display = serializers.CharField(source='get_exception_type_display', read_only=True)
    invoice_number = serializers.CharField(source='invoice.invoice_number', read_only=True)
    invoice_filename = serializers.CharField(source='invoice.original_filename', read_only=True)
    invoice_status = serializers.CharField(source='invoice.status', read_only=True)
    invoice_grand_total = serializers.DecimalField(
        source='invoice.grand_total', max_digits=14, decimal_places=2, read_only=True
    )
    invoice_currency = serializers.CharField(source='invoice.currency', read_only=True)
    vendor_name = serializers.SerializerMethodField()
    related_invoice_summary = RelatedInvoiceSummarySerializer(source='related_invoice', read_only=True)
    resolved_by_username = serializers.CharField(source='resolved_by.username', read_only=True, default=None)

    class Meta:
        model = InvoiceException
        fields = [
            'id',
            'invoice',
            'invoice_number',
            'invoice_filename',
            'invoice_status',
            'invoice_grand_total',
            'invoice_currency',
            'vendor_name',
            'related_invoice',
            'related_invoice_summary',
            'exception_type',
            'exception_type_display',
            'severity',
            'field_name',
            'reason',
            'details',
            'is_resolved',
            'resolved_by',
            'resolved_by_username',
            'resolved_at',
            'resolution_note',
            'detected_at',
        ]

    def get_vendor_name(self, obj):
        inv = obj.invoice
        return inv.vendor.name if inv.vendor else (inv.vendor_name_extracted or 'Unknown Vendor')


class ValidationConfigSerializer(serializers.ModelSerializer):
    class Meta:
        model = ValidationConfig
        fields = [
            'id',
            'rounding_tolerance',
            'duplicate_amount_tolerance',
            'low_confidence_threshold',
            'blur_threshold',
            'require_due_date',
            'max_invoice_age_days',
            'future_date_grace_days',
            'updated_at',
        ]
        read_only_fields = ['id', 'updated_at']
