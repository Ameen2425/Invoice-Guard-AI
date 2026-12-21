"""Serializers for Vendor directory and detail endpoints."""
from rest_framework import serializers
from .models import Vendor


class VendorSerializer(serializers.ModelSerializer):
    invoice_count = serializers.IntegerField(read_only=True, default=0)
    total_invoice_value = serializers.DecimalField(max_digits=16, decimal_places=2, read_only=True, default='0.00')
    open_exception_count = serializers.IntegerField(read_only=True, default=0)
    last_invoice_date = serializers.DateField(read_only=True, allow_null=True, default=None)

    class Meta:
        model = Vendor
        fields = [
            'id',
            'vendor_code',
            'name',
            'normalized_name',
            'tax_id',
            'normalized_tax_id',
            'email',
            'phone',
            'address',
            'is_verified',
            'notes',
            'invoice_count',
            'total_invoice_value',
            'open_exception_count',
            'last_invoice_date',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'vendor_code', 'normalized_name', 'normalized_tax_id', 'created_at', 'updated_at']
