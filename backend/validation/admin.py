from django.contrib import admin
from .models import InvoiceException, ValidationConfig


@admin.register(ValidationConfig)
class ValidationConfigAdmin(admin.ModelAdmin):
    list_display = ('id', 'rounding_tolerance', 'low_confidence_threshold', 'blur_threshold', 'require_due_date', 'updated_at')


@admin.register(InvoiceException)
class InvoiceExceptionAdmin(admin.ModelAdmin):
    list_display = ('id', 'invoice', 'exception_type', 'severity', 'field_name', 'is_resolved', 'detected_at')
    list_filter = ('exception_type', 'severity', 'is_resolved')
    search_fields = ('reason', 'invoice__invoice_number')
